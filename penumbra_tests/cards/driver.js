// cards suite - page half (2026-10-28). The card view on the REAL main.js, colmenu harness (saveconf
// fixture, 300 rows; shown V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS; hidden H_*; g* grouped by
// H_GROUP, p* on a pivot). run.py reads R.chk / R.info; the scenario list and what each proves are
// in run.py's CHK.
(function () {
  var SCN = window.__SCN;
  var P = new URLSearchParams(location.search);
  var R = { scn: SCN, chk: {}, info: {}, errors: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
  function q(s, root) { return (root || document).querySelector(s); }
  function qa(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function C() { return window.Penumbra && window.Penumbra.cards; }
  function host() { return q('#pnbCardsHost'); }
  function sw() { return q('#pnbCardsSwitch'); }
  function vis(el) { return !!(el && !el.hidden && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  function on() { return document.body.classList.contains('pnb-cards-on'); }
  function cards() { return qa('#pnbCardsHost .pnb-card'); }
  function fth(name) { return q('#tableHeader th[data-colname="' + name + '"]'); }
  function colPos(name) { var ths = qa('#tableHeader th'); for (var i = 0; i < ths.length; i++) if (ths[i].getAttribute('data-colname') === name) return i; return -1; }
  function td(tr, name) { var p = colPos(name); return p >= 0 ? tr.cells[p] : null; }
  function tdText(tr, name) { var c = td(tr, name); return c ? c.textContent.trim() : null; }
  function shownRows() { return qa('#resultsTable > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }); }
  function rowIdx(tr) { return window.Penumbra.cardsHost.rowIndex(tr); }
  function cardRows() { return cards().map(function (c) { return parseInt(c.getAttribute('data-row'), 10); }); }
  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : null; }
  function opt(view) { return q('#pnbCardsSwitch .pnb-cseg-opt[data-view="' + view + '"]'); }
  async function pickView(view) { opt(view).click(); await until(function () { return view === 'cards' ? (on() && cards().length > 0) : !on(); }, 8000); await sleep(120); }
  function prefs() { try { return JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}'); } catch (e) { return {}; } }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function setSel(id, v) { var s = q('#' + id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }
  function key(el, k) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
  function slots() { var st = C() && C().state(); return st ? st.slots : null; }
  // (clbar) the brand bar's width: the value's place among the page's rows (ties share their run's middle; above zero at least 2%)
  function rankWant(rows, name, v) { var vals = rows.map(function (tr) { return Math.abs(parseFloat(tdText(tr, name))); }).filter(function (x) { return !isNaN(x); }).sort(function (a, b) { return a - b; }); if (vals.length < 2) return 100; var a = vals.indexOf(v), b = vals.lastIndexOf(v), w = (a + b) / 2 / (vals.length - 1) * 100; return (v > 0 && w < 2) ? 2 : w; }
  function tok(o) { var z = pako.deflate(JSON.stringify(o)), s = ''; for (var i = 0; i < z.length; i++) s += String.fromCharCode(z[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function canon(o) { if (Array.isArray(o)) return o.map(canon); if (o && typeof o === 'object') { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = canon(o[k]); }); return r; } return o; }
  function sameKeys(a, b) { return same(canon(a), canon(b)); }
  async function runSearch(qs) {
    var box = q('#tableSearch'); box.value = qs;
    if (window.__HC && typeof window.__HC.runSearch === 'function') window.__HC.runSearch(); else box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await sleep(700);
  }
  // ---- colour: computed rgb[a] blended onto a backdrop, WCAG contrast
  function rgba(s) { var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(s || ''); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; }
  function blend(fg, bg) { var a = fg[3]; return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]; }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function ratio(fg, bg) { var a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function bgOf(el) {   // the first opaque background up the tree, translucent layers blended
    var layers = [];
    for (var e = el; e; e = e.parentElement) { var c = rgba(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } }
    var base = [255, 255, 255, 1];
    for (var i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  }
  function fgOf(el) { var c = rgba(getComputedStyle(el).color), bg = bgOf(el); return c ? blend(c, bg) : null; }
  function applyTheme(t) {
    var b = document.body;
    b.className = b.className.replace(/\btheme-[\w-]+\b/g, '').replace(/\b(is-dark|registry-theme)\b/g, '').replace(/\s+/g, ' ').trim();
    b.classList.add(t.id); if (t.isDark) b.classList.add('is-dark'); if (t.modern) b.classList.add('registry-theme');
    b.setAttribute('data-theme', t.id);
  }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded ' + JSON.stringify({ q: window.__queryDone, h: window.__HC_HIDES, errs: (window.__errors || []).slice(-4), body: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 300) }));
    if (/^g/.test(SCN) && !(await until(function () { return document.querySelectorAll('#groupedResultsContainer tbody tr td').length > 0; }, 20000))) throw new Error('no grouped view');
    if (/^p/.test(SCN) && !(await until(function () { return !!q('#pivotResultTable'); }, 20000))) throw new Error('no pivot');
    await until(function () { return window.Penumbra && window.Penumbra.cardsHost && window.Penumbra.cardsHost.loaded(); }, 10000);
    // the harness SHOWS the Save dialog, whose Enter-to-save eats every Enter (colopt's trap)
    if (window.jQuery) window.jQuery('#saveStateLightbox').hide();
    await sleep(900);
  }
  function thName(name) { var t = fth(name); if (!t) return null; var c = t.cloneNode(true); qa('.sort-icon, button, .pnb-sum-badge, .sr-only', c).forEach(function (x) { x.parentNode.removeChild(x); }); return text(c); }

  var S = {};
  S.cauto = async function () {
    R.chk.switchShown = vis(sw()) && same(qa('#pnbCardsSwitch .pnb-cseg-opt').map(function (o) { return o.getAttribute('data-view'); }), ['table', 'cards']);   // (round S) the board; (bdlay) Table / Cards again: Board is the grouping's layout
    R.chk.tableDefault = !on() && host().hidden && getComputedStyle(q('#resultsTable')).visibility !== 'hidden';
    var before = shownRows().map(rowIdx);
    await pickView('cards');
    R.chk.toCards = on() && vis(host()) && cards().length > 0;
    var pagerCards = (function () { var lb = q('label[for="rowsPerPageSelector"]'); return !!lb && text(lb) === 'Cards:' && /^Cards per page/.test(q('#rowsPerPageSelector').title); })();   // (round I)
    var shownThs = qa('#tableHeader th').filter(function (t) { return t.style.display !== 'none'; }).length;
    R.chk.tableKeptForReaders = window.jQuery('#tableHeader th:visible').length === shownThs && shownThs >= 7 && getComputedStyle(q('#resultsTable')).visibility === 'hidden' && window.jQuery('#resultsTable').is(':visible');
    R.chk.count = cards().length === shownRows().length && cards().length === 200;
    var sl = slots(); R.info.slots = sl;
    R.chk.guessTitle = !!sl && sl.title === 'V_ID';
    R.chk.guessBig = !!sl && sl.big === 'V_AMOUNT';
    R.chk.guessFields = !!sl && same(sl.fields, ['V_NAME', 'V_DATE', 'V_LINK']);
    R.chk.guessNoExtras = !!sl && !sl.pill && !sl.bar && sl.sub.length === 0;
    var rows = shownRows(), cs = cards(), par = true, pi = [];
    for (var i = 0; i < 20 && par; i++) {
      var c = cs[i], tr = rows[i];
      var t1 = text(q('.pnb-card-title', c)), t2 = text(q('.pnb-card-bigval', c)), dd = qa('.pnb-card-fields dd', c), dt = qa('.pnb-card-fields dt', c);
      par = c.getAttribute('data-row') === String(rowIdx(tr)) && t1 === tdText(tr, 'V_ID') && t2 === tdText(tr, 'V_AMOUNT') && text(dd[0]) === tdText(tr, 'V_NAME') && text(dd[1]) === tdText(tr, 'V_DATE') && text(dt[0]) === thName('V_NAME');
      if (!par) pi = [i, t1, tdText(tr, 'V_ID'), t2, tdText(tr, 'V_AMOUNT'), text(dd[0]), tdText(tr, 'V_NAME'), text(dt[0]), thName('V_NAME')];
    }
    R.chk.parity = par; R.info.parity = pi;
    var a1 = q('.pnb-card-fields dd a.resolver-link', cs[0]), a2 = q('a.resolver-link', td(rows[0], 'V_LINK'));
    R.chk.linkKept = !!(a1 && a2 && a1.getAttribute('href') === a2.getAttribute('href'));
    // the filter: the cards follow the rows the search keeps
    await runSearch('Alpha');
    await until(function () { return shownRows().length < 200 && cards().length === shownRows().length; }, 6000);
    var kept = shownRows().map(rowIdx), cr = cardRows();
    R.chk.filtered = kept.length > 0 && kept.length < 200 && same(cr, kept);
    R.info.filtered = [kept.length, cr.length];
    // the sort: a header click re-orders the cards as it re-orders the rows
    fth('V_AMOUNT').click();
    await until(function () { var k = shownRows().map(rowIdx); return same(cardRows(), k) && !same(k, kept); }, 6000);
    var k2 = shownRows().map(rowIdx);
    R.chk.sorted = same(cardRows(), k2) && !same(k2, kept);
    R.chk.prefSaved = (prefs().lrfix || {}).view === 'cards';
    // a11y: a region holding lists of list items, one tab stop, arrows, Enter, Esc, a click
    cs = cards();
    R.chk.roles = host().getAttribute('role') === 'region' && !!host().getAttribute('aria-label') && qa('#pnbCardsHost .pnb-cards-grid').every(function (g) { return g.getAttribute('role') === 'list'; })
      && cs.every(function (c) { return c.getAttribute('role') === 'listitem' && c.parentNode.classList.contains('pnb-cards-grid'); });
    R.chk.oneTabStop = cs.filter(function (c) { return c.tabIndex === 0; }).length === 1 && cs[0].tabIndex === 0;
    cs[0].focus(); key(cs[0], 'ArrowRight'); await sleep(50);
    R.chk.arrowRight = document.activeElement === cs[1] && cs[1].tabIndex === 0 && cs[0].tabIndex === -1;
    key(cs[1], 'ArrowDown'); await sleep(50);
    var ai = cs.indexOf(document.activeElement); R.info.arrowDown = ai;
    R.chk.arrowDown = ai > 1;
    var cur = document.activeElement; key(cur, 'Enter'); await sleep(100);
    // (cdet) Enter selects the card AND opens its details; Escape closes the window with the focus back on the card; a
    // second Escape clears the selection; a click selects and opens too
    R.chk.enterSelects = cur.getAttribute('aria-current') === 'true' && cs.filter(function (c) { return c.getAttribute('aria-current') === 'true'; }).length === 1 && !!C().details && C().details().open && vis(q('#pnbCardDetails'));
    key(document.activeElement, 'Escape'); await sleep(100);
    var closedBack = !!C().details && !C().details().open && document.activeElement === cur;
    key(cur, 'Escape'); await sleep(50);
    R.chk.escClears = closedBack && cs.every(function (c) { return !c.hasAttribute('aria-current'); }) && C().selected() === null;
    q('.pnb-card-title', cs[2]).click(); await sleep(100);
    R.chk.clickSelects = cs[2].getAttribute('aria-current') === 'true' && cs[2].tabIndex === 0 && C().selected() === parseInt(cs[2].getAttribute('data-row'), 10) && !!C().details && C().details().open;
    if (C().closeDetails) C().closeDetails(); await sleep(50);   // (on live before cdet there is no window to close)
    var s = sw(), radios = qa('.pnb-cseg-opt', s);
    R.chk.switchA11y = s.getAttribute('role') === 'radiogroup' && radios.length === 2 && radios.every(function (r) { return r.getAttribute('role') === 'radio'; })
      && opt('cards').getAttribute('aria-checked') === 'true' && opt('table').getAttribute('aria-checked') === 'false' && opt('cards').classList.contains('is-selected');   // (bdlay) two again
    await pickView('table');
    R.chk.pagerWord = pagerCards && (function () { var lb = q('label[for="rowsPerPageSelector"]'); return !!lb && text(lb) === 'Rows:' && /^Rows per page/.test(q('#rowsPerPageSelector').title); })();   // (round I) and back
    R.chk.toTable = !on() && host().hidden && getComputedStyle(q('#resultsTable')).visibility !== 'hidden' && opt('table').getAttribute('aria-checked') === 'true';
    R.chk.prefTable = (prefs().lrfix || {}).view === 'table';   // (csize) an explicit Table pick is kept: the phone default yields to it
    if (P.get('shot')) { await pickView('cards'); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); } await sleep(300); }
  };
  // (2026-11-03, menufix) the space between two cards: the cards' own menu (Card size, Configure cards..., Show as table,
  // Clear all), never the page's or the browser's; Show as table there goes back to the table; inside a card: the card's
  S.cgapm = async function () {
    await pickView('cards');
    var cs = cards(), a = cs[0], b = null;
    for (var i = 1; i < cs.length && !b; i++) { var ra = a.getBoundingClientRect(), rb = cs[i].getBoundingClientRect(); if (Math.abs(rb.top - ra.top) < 2 && rb.left > ra.right) b = cs[i]; }
    var r0 = a.getBoundingClientRect(), r1 = b ? b.getBoundingClientRect() : null;
    var x = r1 ? Math.round((r0.right + r1.left) / 2) : 0, y = Math.round(r0.top + 12), el = r1 ? document.elementFromPoint(x, y) : null;
    var gap = !!el && !el.closest('.pnb-card') && !!el.closest('#pnbCardsHost');
    var ev = gap ? rclick(el, { x: x, y: y }) : null; await sleep(100);
    var m = menu(), ga = acts();
    R.info.gap = { el: el ? el.className : null, x: x, y: y, acts: ga, prevented: ev && ev.defaultPrevented, page: !!q('#pnbPageMenu') };
    R.chk.gapMenu = gap && !!m && text(q('.pnb-hm-name', m)) === 'Cards' && ga.join() === 'cardSize,cardRowHeight,cardConfig,cardsTable,clearPrefs' && !!ev && ev.defaultPrevented && !q('#pnbPageMenu');
    var sizes = false;
    if (m) { q('.pnb-hm-item[data-act="cardSize"]', m).click(); await sleep(150); sizes = qa('.pnb-hm-sub .pnb-hm-item').map(function (i) { return i.getAttribute('data-act'); }).join() === 'cardSize-compact,cardSize-standard,cardSize-large,cardSize-xl'; }
    R.chk.gapSizes = sizes;
    window.Penumbra.colMenu.close();
    var cev = rclickWhite(a); await sleep(100);
    R.chk.gapCardStill = !!menu() && acts().indexOf('cardOpen') >= 0 && cev.defaultPrevented;
    window.Penumbra.colMenu.close();
    if (gap) { rclick(el, { x: x, y: y }); await sleep(100); }
    var went = hmClick('cardsTable'); await until(function () { return !on(); }, 4000); await sleep(150);
    R.chk.gapTable = went && !on();
  };
  // (2026-11-03, menufix2) a card's Show all pill: right-clicked, its card's menu (the browser's before); the card menu's
  // Show every card in full (where a card is cut) and Trim every card again (where one is whole); for this visit
  S.cmore2 = async function () {
    await pickView('cards');
    // three cards taller than the cap: Consistent Row Height on (the harness starts with it off), content added to them
    var rx = q('#spRowExpandToggle');
    if (rx && !rx.checked) { rx.checked = true; rx.dispatchEvent(new Event('change', { bubbles: true })); }
    await until(function () { return host().style.getPropertyValue('--pnb-card-cap') !== ''; }, 3000);
    cards().slice(0, 3).forEach(function (c) { var f = q('.pnb-card-fields', c) || c, d = document.createElement('div'); d.className = 'zz-tall'; d.style.height = '700px'; d.textContent = 'tall'; f.appendChild(d); });
    await until(function () { return cards().some(function (c) { return !!q(':scope > .pnb-card-more', c); }); }, 4000);
    var cut = cards().filter(function (c) { return c.classList.contains('is-clipped'); }), c0 = cut[0], pill = c0 ? q(':scope > .pnb-card-more', c0) : null;
    var ev = pill ? rclick(pill) : null; await sleep(120);
    var a0 = acts();
    R.info.pill = { cut: cut.length, acts: a0, name: menu() ? text(q('.pnb-hm-name', menu())) : null };
    R.chk.pillMenu = !!pill && !!ev && ev.defaultPrevented && !!menu() && a0.indexOf('cardOpen') >= 0 && text(q('.pnb-hm-name', menu())) === text(q('.pnb-card-title', c0));
    R.chk.allOffered = a0.indexOf('cardsAllOpen') > a0.indexOf('cardOpen') && a0.indexOf('cardsAllClose') < 0;
    hmClick('cardsAllOpen'); await sleep(400);
    var stillCut = cards().filter(function (c) { return c.classList.contains('is-clipped'); }).length, opened = cards().filter(function (c) { return c.classList.contains('is-open'); }).length;
    R.chk.allOpens = cut.length > 1 && stillCut === 0 && opened >= cut.length;
    rclickWhite(cards()[0]); await sleep(120);
    var a1 = acts();
    R.chk.trimOffered = a1.indexOf('cardsAllClose') >= 0 && a1.indexOf('cardsAllOpen') < 0;
    hmClick('cardsAllClose'); await sleep(400);
    R.chk.allTrims = cards().filter(function (c) { return c.classList.contains('is-open'); }).length === 0 && cards().filter(function (c) { return c.classList.contains('is-clipped'); }).length === cut.length;
    R.info.counts = { cut: cut.length, stillCut: stillCut, opened: opened };
  };
  // (2026-11-03, menufix3; the user's picks) a card's Hide this field / Show only this field: the card layout (the table's
  // columns as they were), each with Undo; a card's sorts named by the field; the details window: Print this card..., and
  // its Hide still the table's (the window shows the table's columns)
  S.cfld3 = async function () {
    await pickView('cards');
    function slots() { var st = C().state(); return st && st.slots ? JSON.parse(JSON.stringify(st.slots)) : null; }
    function shownCols() { return qa('#tableHeader th[data-colname]').filter(function (t) { return t.style.display !== 'none'; }).map(function (t) { return t.getAttribute('data-colname'); }); }
    function fieldEl(card, name) { return q('.pnb-card-fields [data-col="' + name + '"]', card) || q('[data-col="' + name + '"]', card); }
    var s0 = slots(), cols0 = shownCols(), c0 = cards()[0], fx = s0 && s0.fields && s0.fields[0], fe = fx ? fieldEl(c0, fx) : null;
    // its sorts: named by the field
    rclick(q('.pnb-card-title', c0)); await sleep(120);
    var sa = menu() ? q('.pnb-hm-item[data-act="sortAsc"] .pnb-hm-label', menu()) : null;
    R.chk.sortNamed = !!sa && sa.textContent === 'Sort by ' + s0.title + ': ascending';
    R.info.sort = { label: sa ? sa.textContent : null, title: s0 && s0.title };
    window.Penumbra.colMenu.close();
    // Hide this field: off the card, the table untouched; Undo puts it back
    if (fe) { rclick(fe); await sleep(120); }
    var hid = hmClick('hide'); await sleep(500);
    var s1 = slots(), cols1 = shownCols();
    R.chk.hideCard = !!fx && hid && s1.fields.indexOf(fx) < 0 && same(cols1, cols0);
    var ub = qa('button.pnb-hm-undo').filter(function (b) { return !b.disabled; }).pop();
    if (ub) { ub.click(); await sleep(500); }
    R.chk.hideUndo = !!ub && slots().fields.indexOf(fx) >= 0;
    R.info.hide = { fx: fx, s1: s1, cols: [cols0.length, cols1.length], undo: !!ub };
    // Show only this field: the title and this field; the table untouched
    c0 = cards()[0]; fe = fieldEl(c0, fx);
    if (fe) { rclick(fe); await sleep(120); }
    var sh = menu() ? q('.pnb-hm-item[data-act="show"]', menu()) : null; if (sh) { sh.click(); await sleep(200); }
    var on = q('.pnb-hm-sub .pnb-hm-item[data-act="only"]'); if (on) { on.click(); await sleep(500); }
    var s2 = slots();
    R.chk.onlyCard = !!on && s2.title === s0.title && s2.fields.length === 1 && s2.fields[0] === fx && !s2.sub.length && !s2.pill && !s2.bar && same(shownCols(), cols0);
    R.info.only = s2;
    ub = qa('button.pnb-hm-undo').filter(function (b) { return !b.disabled; }).pop(); if (ub) { ub.click(); await sleep(500); }
    // the details window: Print this card... (its own button's press), and Hide there the table's (it shows the table's columns)
    C().openDetails(cards()[0]); await until(detOpen, 3000); await sleep(150);
    var pr = 0, spy = function (e) { if (e.target && e.target.closest && e.target.closest('.pnb-cdet-print')) { pr++; e.stopImmediatePropagation(); e.preventDefault(); } };
    document.addEventListener('click', spy, true);
    var body = q('#pnbCardDetails .pnb-cdet-body'), br = body.getBoundingClientRect();
    rclick(body, { x: br.right - 6, y: br.bottom - 6 }); await sleep(120);
    var da = acts(); hmClick('cardPrint'); await sleep(200);
    document.removeEventListener('click', spy, true);
    R.chk.detPrint = da.indexOf('cardPrint') >= 0 && pr === 1;
    var dv = q('#pnbCardDetails .pnb-cdet-fields .pnb-card-val[data-col]') || q('#pnbCardDetails .pnb-card-val[data-col]'), dn = dv ? dv.getAttribute('data-col') : null;
    if (dv) { rclick(dv); await sleep(120); }
    var dfa = acts(); hmClick('hide'); await sleep(500);
    R.chk.detHideTable = !!dn && dfa.indexOf('cardPrint') >= 0 && shownCols().indexOf(dn) < 0;
    R.info.det = { acts: da, fieldActs: dfa, dn: dn, printed: pr };
    C().closeDetails(); await sleep(100);
  };
  S.cpage = async function () {
    await pickView('cards');
    R.chk.pageSize = cards().length === 25 && same(cardRows(), shownRows().map(rowIdx)) && /Page 1 of 12/.test(text(q('#pageInfo')));
    q('#nextPageBtn').click();
    await until(function () { return /Page 2 of/.test(text(q('#pageInfo'))) && same(cardRows(), shownRows().map(rowIdx)); }, 6000);
    R.chk.nextPage = /Page 2 of 12/.test(text(q('#pageInfo'))) && cards().length === 25 && same(cardRows(), shownRows().map(rowIdx)) && cardRows()[0] === 25;
    q('#lastPageBtn').click();
    await until(function () { return /Page 12 of/.test(text(q('#pageInfo'))) && same(cardRows(), shownRows().map(rowIdx)); }, 6000);
    var rows = shownRows(), cs = cards(), ok = rows.length === 25 && cs.length === 25;
    for (var i = 0; i < cs.length && ok; i++) { var t = text(q('.pnb-card-title', cs[i])); ok = !!t && t === tdText(rows[i], 'V_ID') && text(q('.pnb-card-bigval', cs[i])) === tdText(rows[i], 'V_AMOUNT') && tdText(rows[i], 'V_AMOUNT') !== ''; }
    R.chk.lastPageFilled = ok; R.info.last = [rows.length, cs.length, text(q('#pageInfo'))];
    var sel = q('#rowsPerPageSelector'); sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await until(function () { return cards().length === 300; }, 8000);
    R.chk.rowsPerPageAll = cards().length === 300 && same(cardRows(), shownRows().map(rowIdx));
  };
  S.cfull = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.bootsCards = on() && cards().length === 200 && C().view() === 'cards';
    var sl = slots(); R.info.slots = sl;
    R.chk.slots = same(sl, { title: 'V_NAME', sub: ['V_ID', 'V_STATUS'], big: 'H_AMT', pill: 'V_STATUS', bar: 'H_NUM', fields: ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE'] });
    var rows = shownRows(), cs = cards(), c0 = cs[0], r0 = rows[0], raw = window.Penumbra.cardsHost.rows()[rowIdx(r0)];
    var big = text(q('.pnb-card-bigval', c0));
    R.chk.hiddenFilled = !!big && big === tdText(r0, 'H_AMT') && big === String(raw.get('H_AMT')) && fth('H_AMT').style.display === 'none';
    var pill = q('.pnb-card-pill', c0);
    R.chk.pillPlain = !!pill && text(pill) === tdText(r0, 'V_STATUS') && !pill.classList.contains('is-ruled') && !pill.getAttribute('style');
    var max = 0; rows.forEach(function (tr) { var v = parseFloat(tdText(tr, 'H_NUM')); if (v > max) max = v; });
    var meter = q('.pnb-card-meter', c0), bar = meter && meter.firstElementChild, w = bar ? parseFloat(bar.style.width) : -1, want = rankWant(rows, 'H_NUM', Math.abs(parseFloat(tdText(r0, 'H_NUM'))));   // (clbar) the value's place among the page's rows
    R.chk.barFallback = !!meter && !meter.classList.contains('is-ruled') && Math.abs(w - want) < 0.2 && !bar.style.background;
    R.info.bar = [w, want, max];
    var sub = text(q('.pnb-card-sub', c0));
    R.chk.subShown = !!sub && sub.indexOf(tdText(r0, 'V_ID')) >= 0 && sub.indexOf(tdText(r0, 'V_STATUS')) >= 0;
    R.chk.fieldLabels = same(qa('.pnb-card-fields dt', c0).map(text), ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE'].map(thName));
    var dd = qa('.pnb-card-fields dd', c0).map(text);
    R.chk.fieldValues = dd[0] === tdText(r0, 'V_DATE') && dd[1] === tdText(r0, 'V_LINK') && dd[2] === tdText(r0, 'H_TEXT') && !!dd[2] && dd[3] === tdText(r0, 'H_CODE') && !!dd[3];
    R.info.dd = dd;
  };
  S.chl = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var rows = shownRows(), cs = cards(), closed = [], open = [], mism = [];
    for (var i = 0; i < cs.length; i++) {
      var pill = q('.pnb-card-pill', cs[i]), cell = td(rows[i], 'V_STATUS'); if (!pill) continue;
      if (text(pill) === 'Closed') { closed.push([pill, cell]); if (pill.style.backgroundColor !== cell.style.backgroundColor || pill.style.color !== cell.style.color || !cell.style.backgroundColor) mism.push([i, pill.getAttribute('style'), cell.getAttribute('style')]); }
      else open.push(pill);
    }
    R.chk.ruledPills = closed.length > 0 && closed.every(function (p) { return p[0].classList.contains('is-ruled') && !!p[0].style.backgroundColor; });
    R.chk.plainPills = open.length > 0 && open.every(function (p) { return !p.classList.contains('is-ruled') && !p.getAttribute('style'); });
    R.chk.pillMatchesCell = closed.length > 0 && mism.length === 0;
    R.info.hl = [closed.length, open.length, mism.slice(0, 3)];
    // (cedge, 2026-11-03) the status edge: a Closed card's left edge in its pill's colour - the rule's dark red text over
    // its pale fill (the more colourful); an Open card none; painted (css); the details window's head a 4px bar (an
    // Open one's none); the email's cards; the rule changed (a green fill, white text: the fill); a dark theme (the
    // restyle) keeps the fill, not the white text that stands out more there
    function edgeVar(el) { return el ? (el.style.getPropertyValue('--pnb-card-edge') || '').trim() : ''; }
    function closedCards() { return cards().filter(function (x) { var p = q('.pnb-card-pill', x); return !!p && text(p) === 'Closed'; }); }
    var all0 = cards(), eRed = closedCards(), eOpen = all0.filter(function (x) { return eRed.indexOf(x) < 0 && !!q('.pnb-card-pill', x); });
    var want = closed.length ? closed[0][1].style.color : '', ri = eRed.length ? all0.indexOf(eRed[0]) : -1, oi = eOpen.length ? all0.indexOf(eOpen[0]) : -1;
    R.chk.edgeRuled = eRed.length > 0 && !!want && eRed.every(function (c) { return edgeVar(c) === want; });
    R.chk.edgePlain = eOpen.length > 0 && eOpen.every(function (c) { return !edgeVar(c) && getComputedStyle(c).backgroundImage === 'none'; });
    R.chk.edgePainted = eRed.length > 0 && eRed.every(function (c) { var b = getComputedStyle(c).backgroundImage; return /linear-gradient/.test(b) && b.indexOf(want) >= 0; });
    R.info.edge = { want: want, n: [eRed.length, eOpen.length], red: eRed.slice(0, 2).map(edgeVar), open: eOpen.slice(0, 2).map(function (c) { return c.getAttribute('style'); }), bg: eRed[0] ? getComputedStyle(eRed[0]).backgroundImage : null };
    async function detHead(i) {
      C().openDetails(cards()[i]); await until(function () { return !!q('#pnbCardDetails .pnb-cdet-card'); }, 3000); await sleep(100);
      var dh = q('#pnbCardDetails .pnb-cdet-card'), dcs = dh ? getComputedStyle(dh) : null, o = dh ? { v: edgeVar(dh), w: dcs.borderLeftWidth, c: dcs.borderLeftColor } : null;
      try { C().closeDetails(); } catch (e) { } await sleep(150);
      return o;
    }
    var dR = ri >= 0 ? await detHead(ri) : null, dO = oi >= 0 ? await detHead(oi) : null;
    R.chk.edgeDetail = !!dR && dR.v === want && dR.w === '4px' && dR.c === want && !!dO && !dO.v && dO.w === '0px';
    R.info.edgeDet = [dR, dO];
    var mc = mailCards(mailBox(C().emailHtml({ size: 'standard' }))), mEdge = mc.filter(function (d) { return /border-left:4px solid/.test(d.getAttribute('style') || ''); });
    R.chk.edgeMail = mc.length === all0.length && mEdge.length === eRed.length && mEdge.length > 0 && mEdge.every(function (d) { return d.getAttribute('style').indexOf('border-left:4px solid ' + want + ';') >= 0; });
    R.info.edgeMail = [mc.length, all0.length, mEdge.length, mEdge[0] && mEdge[0].getAttribute('style')];
    // the rule changed in the column options: a green fill, white text
    var green = 'rgb(46, 125, 50)';
    window.Penumbra.setColOpt('V_STATUS', 'highlight', [{ id: 'g1', w: 'V_STATUS = //Closed//', css: 'background-color: #2e7d32; color: #ffffff' }]);
    await until(function () { var c = closedCards(); return c.length > 0 && c.every(function (x) { return edgeVar(x) === green; }); }, 3000);
    var gc = closedCards(), gcell = shownRows().map(function (tr) { return td(tr, 'V_STATUS'); }).filter(function (c) { return c && c.textContent.trim() === 'Closed'; })[0];
    R.chk.edgeRule = gc.length > 0 && gc.every(function (x) { return edgeVar(x) === green; });
    R.info.edgeRule = [gc.length, gc.slice(0, 2).map(edgeVar), gcell && gcell.getAttribute('style')];
    // a dark theme: the cards restyled - the green fill kept (the white text stands out more there, but is no colour)
    var dark = (window.__THEMES || []).filter(function (t) { return t.isDark; })[0], cls0 = document.body.className;
    if (dark) { applyTheme(dark); await sleep(900); }
    var tc = closedCards();
    R.chk.edgeTheme = !!dark && tc.length > 0 && tc.every(function (x) { return edgeVar(x) === green; });
    R.info.edgeTheme = [dark && dark.id, tc.length, tc.slice(0, 2).map(edgeVar)];
    document.body.className = cls0; await sleep(600);
    // (cedge2, the user: no edge from a Highlight swatch) the editor's swatches write theme variables (colfmt hlCss):
    // the card's edge carries the variable (it follows the theme); the email's cards a colour mail reads - the edge and
    // the pill, no var()
    var sw = 'var(--accent-danger, #c62828)', swCss = window.PenumbraColFmt && window.PenumbraColFmt.hlCss ? window.PenumbraColFmt.hlCss({ tx: 'red', fl: 'red' }) : 'color: ' + sw + '; background-color: var(--pnb-hl-red, #fbd9d6)';
    window.Penumbra.setColOpt('V_STATUS', 'highlight', [{ id: 's1', w: 'V_STATUS = //Closed//', css: swCss }]);
    await until(function () { var c = closedCards(); return c.length > 0 && c.every(function (x) { return edgeVar(x) === sw; }); }, 3000);
    var vc = closedCards(), vcell = shownRows().map(function (tr) { return td(tr, 'V_STATUS'); }).filter(function (c) { return c && c.textContent.trim() === 'Closed'; })[0];
    R.chk.edgeSwatch = vc.length > 0 && vc.every(function (x) { return edgeVar(x) === sw && /linear-gradient/.test(getComputedStyle(x).backgroundImage); });
    var mc2 = mailCards(mailBox(C().emailHtml({ size: 'standard' }))), mv = mc2.filter(function (d) { return /border-left:4px solid/.test(d.getAttribute('style') || ''); });
    var mp = mv.map(function (d) { var s = d.querySelector('span[style*="border-radius:10px"]'); return s ? s.getAttribute('style') : ''; });
    R.chk.edgeSwatchMail = mv.length > 0 && mv.length === vc.length && mv.every(function (d) { return /border-left:4px solid rgb\(/.test(d.getAttribute('style')) && d.getAttribute('style').indexOf('var(') < 0; })
        && mp.every(function (s) { return !!s && s.indexOf('var(') < 0 && /background-color:\s*rgb\(/.test(s); });
    R.info.edgeSwatch = [swCss, vc.length, vc.slice(0, 2).map(edgeVar), vcell && vcell.getAttribute('style'), mv.length, mv[0] && mv[0].getAttribute('style'), mp[0]];
    // a dark theme: the email's edge the variable as the dark theme computes it (the colours read again, not the light ones kept)
    function computed(v) { var p = document.createElement('i'); p.style.color = v; document.body.appendChild(p); var c = getComputedStyle(p).color; p.remove(); return c; }
    var light = computed(sw), dk = dark, cls1 = document.body.className;
    if (dk) { applyTheme(dk); await sleep(900); }
    var darkC = computed(sw), mc3 = mailCards(mailBox(C().emailHtml({ size: 'standard' }))), mv3 = mc3.filter(function (d) { return /border-left:4px solid/.test(d.getAttribute('style') || ''); });
    R.chk.edgeSwatchTheme = !!dk && darkC !== light && mv3.length > 0 && mv3.every(function (d) { return d.getAttribute('style').indexOf('border-left:4px solid ' + darkC + ';') >= 0; });
    R.info.edgeSwatchTheme = [dk && dk.id, light, darkC, mv3.length, mv3[0] && mv3[0].getAttribute('style')];
    // (2026-11-19, mut4) the rule's two variables are CHOSEN, no longer fixed to --text-muted on --bg-surface-alt. Under Low Shade
    // Default (e65935d, 2026-11-11) the page without a theme class gives --text-muted #5a6472: its spread is 24, "colourful" to
    // the edge's rule, so the light colours kept through a theme change picked the same edge as the dark ones read again and
    // e2-sig survived. The pair is the first whose edge under the dark theme DIFFERS when the light colours are kept (the
    // edge's own rule, penumbra_cards.js edgeOf, worked out here from the colours as the page computes them); none: red.
    var G_VARS = ['var(--text-muted, #666666)', 'var(--bg-surface-alt, #f8f9fa)', 'var(--text-main, #222222)', 'var(--border-color, #dddddd)', 'var(--bg-body, #f0f0f0)'];
    function gRgb(v) { var m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,\/]\s*([\d.]+)(%?))?\s*\)$/.exec(computed(v) || ''); return m ? [+m[1], +m[2], +m[3], m[4] ? parseFloat(m[4]) / (m[5] ? 100 : 1) : 1] : null; }
    function gRead() { var o = { base: gRgb('var(--bg-surface, #fff)') || [255, 255, 255, 1] }; G_VARS.forEach(function (v) { o[v] = gRgb(v); }); return o; }
    function gLum(c) { function f(x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); } return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
    function gPick(fl, tx, cols, base) {   // the fill, then the text: the most colourful one (spread >= 24), else the one that stands out most from the card
      var lb = gLum(base), best = '', bc = -1, grey = '', gk = 0;
      [fl, tx].forEach(function (v) {
        var c = cols[v]; if (!c || c[3] < 0.25) return;
        var l = gLum(c), k = (Math.max(l, lb) + 0.05) / (Math.min(l, lb) + 0.05), ch = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
        if (k < 1.05) return;
        if (ch >= 24) { if (ch > bc) { bc = ch; best = v; } } else if (k > gk) { gk = k; grey = v; }
      });
      return best || grey;
    }
    var gDark = dk ? gRead() : null;   // (the dark theme is on here)
    document.body.className = cls1; await sleep(600);
    var gLight = gRead(), gPair = null, gTry = [[G_VARS[0], G_VARS[1]]];
    G_VARS.forEach(function (t) { G_VARS.forEach(function (f) { if (t !== f) gTry.push([t, f]); }); });
    for (var gi = 0; gDark && gi < gTry.length && !gPair; gi++) {
      var gL = gPick(gTry[gi][1], gTry[gi][0], gLight, gLight.base), gD = gPick(gTry[gi][1], gTry[gi][0], gDark, gDark.base), gS = gPick(gTry[gi][1], gTry[gi][0], gLight, gDark.base);
      if (gL && gD && gS !== gD) gPair = { tx: gTry[gi][0], fl: gTry[gi][1], light: gL, dark: gD, kept: gS };
    }
    var gTx = gPair ? gPair.tx : G_VARS[0], gFl = gPair ? gPair.fl : G_VARS[1], gWantL = gPair ? gPair.light : gTx, gWantD = gPair ? gPair.dark : gTx;
    window.Penumbra.setColOpt('V_STATUS', 'highlight', [{ id: 'g2', w: 'V_STATUS = //Closed//', css: 'color: ' + gTx + '; background-color: ' + gFl }]);
    await until(function () { var c = closedCards(); return c.length > 0 && c.every(function (x) { return edgeVar(x) === gWantL; }); }, 3000);
    var gl = closedCards().slice(0, 3).map(edgeVar), cls2 = document.body.className;
    if (dk) { applyTheme(dk); await sleep(900); }
    var gd = closedCards();
    R.chk.edgeGreyTheme = !!dk && !!gPair && gl.length > 0 && gl.every(function (v) { return v === gWantL; }) && gd.length > 0 && gd.every(function (x) { return edgeVar(x) === gWantD; });
    R.info.edgeGreyTheme = [dk && dk.id, gPair, gl, gd.slice(0, 3).map(edgeVar), computed(gTx), computed(gFl)];
    document.body.className = cls2; await sleep(600);
  };
  // (cfmt) a cell's highlight worn by its value on the card; changed in the column options while the cards show
  S.cfmt = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    await sleep(200);
    // (cfmt2) 300 rows: drawn once (a frame's timestamp is not a second draw's `again`)
    R.chk.firstDrawOnce = !!C().state() && C().state().again === false;
    R.info.firstDraw = C().state() && C().state().again;
    var rows = shownRows(), cs = cards(), n = Math.min(cs.length, rows.length), bad = { t: [], s: [], sp: [], b: [], f: [], fp: [] }, closed = 0, open = 0;
    for (var i = 0; i < n; i++) {
      var c = cs[i], tr = rows[i];
      var ti = q('.pnb-card-title', c), tc = td(tr, 'V_NAME');
      if (!(ti && tc.style.backgroundColor && ti.style.backgroundColor === tc.style.backgroundColor && ti.style.color === tc.style.color)) bad.t.push(i);
      var sv = q('.pnb-card-sub .pnb-card-val[data-col="V_STATUS"]', c), sc = td(tr, 'V_STATUS');
      if (sc.textContent.trim() === 'Closed') { closed++; if (!(sv && sv.style.fontStyle === 'italic' && sv.style.color === sc.style.color && !!sc.style.color)) bad.s.push(i); }
      else { open++; if (sv && sv.getAttribute('style')) bad.sp.push(i); }
      var bv = q('.pnb-card-bigval', c), bc = td(tr, 'H_AMT');
      if (bv && !(bc.style.backgroundColor && bv.style.backgroundColor === bc.style.backgroundColor)) bad.b.push(i);
      var fd = q('.pnb-card-fields dd[data-col="V_DATE"]', c);
      if (!(fd && fd.style.fontWeight === 'bold' && fd.style.textDecoration.indexOf('underline') >= 0)) bad.f.push(i);
      var fi = q('.pnb-card-fields dd[data-col="V_ID"]', c);
      if (fi && fi.getAttribute('style')) bad.fp.push(i);
    }
    R.info.cfmt = [n, closed, open, bad];
    R.chk.titleRuled = n > 0 && bad.t.length === 0;
    R.chk.subRuled = closed > 0 && bad.s.length === 0;
    R.chk.subPlain = open > 0 && bad.sp.length === 0;
    R.chk.bigRuled = n > 0 && !!q('.pnb-card-bigval', cs[0]) && bad.b.length === 0;
    R.chk.fieldRuled = n > 0 && bad.f.length === 0;
    R.chk.fieldPlain = n > 0 && !!q('.pnb-card-fields dd[data-col="V_ID"]', cs[0]) && bad.fp.length === 0;
    // a rule added to V_ID in its column options: the cell is painted in place, the cards must follow
    window.Penumbra.setColOpt('V_ID', 'highlight', [{ id: 'x1', w: '', css: 'color: #6a1b9a' }]);
    await until(function () { var d = q('.pnb-card-fields dd[data-col="V_ID"]', cards()[0]); return !!(d && d.style.color); }, 3000);
    var d0 = q('.pnb-card-fields dd[data-col="V_ID"]', cards()[0]), c0 = td(shownRows()[0], 'V_ID');
    R.chk.liveRule = !!(d0 && c0.style.color && d0.style.color === c0.style.color);
    R.info.liveRule = [d0 && d0.getAttribute('style'), c0 && c0.getAttribute('style')];
    // a format picked for the big number's column: the cell is written again in place, the card's text must follow
    var before = text(q('.pnb-card-bigval', cards()[0]));
    window.Penumbra.setColOpt('H_AMT', 'format', 'currency:0');
    await until(function () { var b = q('.pnb-card-bigval', cards()[0]); return !!b && text(b) !== before; }, 3000);
    var after = text(q('.pnb-card-bigval', cards()[0])), cellNow = tdText(shownRows()[0], 'H_AMT');
    R.chk.liveFormat = !!after && after !== before && after === cellNow && after.indexOf('$') === 0;
    R.info.liveFormat = [before, after, cellNow];
    // (cfmt2) the big number's menu: Filter to / Exclude name the value as shown ($...), the filter keeps the stored value
    var bvEl = q('.pnb-card-bigval', cards()[0]), bcell = td(shownRows()[0], 'H_AMT');
    rclick(bvEl); await sleep(100);
    var fi2 = menu() ? q('.pnb-hm-item[data-act="cellFilter"]', menu()) : null, ex2 = menu() ? q('.pnb-hm-item[data-act="cellExclude"]', menu()) : null;
    if (!fi2) { var fs2 = await openSub('filterMenu'); fi2 = fs2 ? q('.pnb-hm-item[data-act="cellFilter"]', fs2) : null; ex2 = fs2 ? q('.pnb-hm-item[data-act="cellExclude"]', fs2) : null; }
    var raw2 = bcell && bcell.getAttribute('data-pnb-raw'), lab2 = fi2 ? text(q('.pnb-hm-label', fi2) || fi2) : null;
    R.chk.menuShown = !!raw2 && !!fi2 && !!ex2 && lab2.indexOf('Filter to "' + text(bvEl) + '"') === 0 && text(q('.pnb-hm-label', ex2) || ex2).indexOf('Exclude "' + text(bvEl) + '"') === 0;
    if (fi2) { fi2.click(); await until(function () { return q('#tableSearch').value.replace(/\\/g, '').indexOf(raw2) >= 0; }, 3000); }
    var box2 = q('#tableSearch').value;
    R.chk.menuShown = R.chk.menuShown && box2.replace(/\\/g, '').indexOf(raw2) >= 0 && box2.indexOf('$75') < 0;
    R.info.menu = [lab2, box2, raw2, text(bvEl)];
    if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(80); if (menu()) document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await sleep(60); }
    // the details window: the same fields wear the same styles
    C().openDetails(cards()[0]);
    await until(function () { return !!q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]'); }, 3000);
    var dd = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]'), dt = q('#pnbCardDetails .pnb-card-title');
    R.chk.detRuled = !!(dd && dd.style.fontWeight === 'bold' && dt && dt.style.backgroundColor);
    R.info.det = [dd && dd.getAttribute('style'), dt && dt.getAttribute('style')];
    try { C().closeDetails(); } catch (e) { }
    // (cfmt2) the window's buttons named for whom they act
    await sleep(100); C().openConfig(); await sleep(150);
    R.chk.buttonWords = text(cbtn('pnb-ccfg-reset')) === 'Reset' && !cbtn('pnb-ccfg-default') && !cbtn('pnb-ccfg-nodefault') && !cbtn('pnb-ccfg-editor')   // (cfix) Make default for everyone gone
      && !/Use the report|Use as the report|Make default/.test(cfg().textContent);
    R.info.words = [text(cbtn('pnb-ccfg-reset')), !!cbtn('pnb-ccfg-default'), !!cbtn('pnb-ccfg-nodefault'), cbtn('pnb-ccfg-reset').title];
    C().closeConfig();
  };
  // (cfmt2) 2,500 rows: main.js defers its format pass 50 ms; the cards must show the highlights after it, a page turn too
  S.cfmtbig = async function () {
    await until(function () { return on() && cards().length > 0; }, 15000);
    function ruled() { var rows = shownRows(), cs = cards(), n = Math.min(rows.length, cs.length), bad = 0; for (var i = 0; i < n; i++) { var ti = q('.pnb-card-title', cs[i]), tc = td(rows[i], 'V_NAME'); if (!(ti && tc.style.backgroundColor && ti.style.backgroundColor === tc.style.backgroundColor)) bad++; } return { n: n, bad: bad }; }
    await until(function () { var r = ruled(); return r.n > 0 && r.bad === 0; }, 3000);
    var r1 = ruled(); R.info.big1 = [r1, shownRows().length, text(q('#pageInfo'))];
    R.chk.bigRuled = r1.n === 25 && r1.bad === 0;
    var calls = 0, F = C().formatted; C().formatted = function () { calls++; return F.apply(this, arguments); };
    q('#nextPageBtn').click();
    await until(function () { return /Page 2 of/.test(text(q('#pageInfo'))) && cards().length === 25; }, 6000);
    await until(function () { var r = ruled(); return r.n > 0 && r.bad === 0 && calls > 0; }, 3000);
    var r2 = ruled(); R.info.big2 = [r2, calls, text(q('#pageInfo'))];
    R.chk.pageTurnRuled = /Page 2 of/.test(text(q('#pageInfo'))) && r2.n === 25 && r2.bad === 0;
    R.chk.hookRedraw = calls >= 1;
    C().formatted = F;
  };
  S.cbar = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var rows = shownRows(), cs = cards(), cell = td(rows[0], 'V_AMOUNT'), bg = cell.style.backgroundImage || '';
    var m = /linear-gradient\(\s*90deg\s*,\s*((?:rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}))\s+0%\s*,\s*(?:rgba?\([^)]*\)|#[0-9a-fA-F]{3,8})\s+(\d+(?:\.\d+)?)%/.exec(bg);
    R.chk.cellHasBar = !!m; R.info.bg = bg.slice(0, 160);
    var meter = q('.pnb-card-meter', cs[0]), bar = meter && meter.firstElementChild;
    R.chk.barFromCell = !!(m && meter && meter.classList.contains('is-ruled') && Math.abs(parseFloat(bar.style.width) - parseFloat(m[2])) < 0.2);
    R.chk.barColor = !!(m && bar && bar.style.background && rgba(getComputedStyle(bar).backgroundColor) && same(rgba(getComputedStyle(bar).backgroundColor).slice(0, 3), rgba(m[1].indexOf('#') === 0 ? hexToRgb(m[1]) : m[1]).slice(0, 3)));
    R.info.bar = [bar && bar.style.width, m && m[2], bar && bar.style.background, m && m[1]];
  };
  function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); return 'rgb(' + parseInt(h.slice(0, 2), 16) + ', ' + parseInt(h.slice(2, 4), 16) + ', ' + parseInt(h.slice(4, 6), 16) + ')'; }
  S.cesc = async function () {
    await pickView('cards'); await sleep(400);
    R.chk.noScript = window.__pwn === undefined;
    var t = text(q('.pnb-card-title', cards()[0]));
    R.chk.tagAsText = !!t && t.indexOf('<img') >= 0 && !q('.pnb-card-title img', cards()[0]);
    R.info.title = t;
  };
  S.coff = async function () {
    R.chk.switchHidden = !vis(sw());
    R.chk.hostHidden = !vis(host()) && !on();
    // (round N) every report offers cards; the switch waits for a reason to show (a default, a pick, an ask, cards on)
    R.chk.offeredHidden = !!C() && C().offered() === true && typeof C().switchShown === 'function' && C().switchShown() === false;
    if (C()) C().set('cards'); await sleep(300);
    R.chk.setShows = on() && vis(host()) && vis(sw());
    if (C()) C().set('table'); await sleep(300);
    R.chk.switchStays = !on() && vis(sw()) && (prefs().lrfix || {}).view === 'table';   // (the viewer used cards here: the pick keeps it)
    // (round J, cardsmenu 2) the option off, the table's own menu still offers Show as cards: a pick shows them for
    // this visit, the switch with them (to go back), at the size picked
    var ctd = td(shownRows()[1], 'V_NAME'); rclick(ctd); await sleep(80);
    var has = !!menu() && acts().indexOf('showCards') >= 0, sub = has ? await openSub('showCards') : null;
    var cp = sub ? q('.pnb-hm-item[data-act="showCards-compact"]', sub) : null;
    if (cp) cp.click();
    await until(function () { return on() && cards().length > 0; }, 4000); await sleep(100);
    R.chk.offFlyout = has && !!cp && on() && cards().length > 0 && C().size() === 'compact' && vis(sw()) && C().offered() === true;
    R.info.offFlyout = { has: has, sub: !!sub, on: on(), size: C() ? C().size() : null, sw: vis(sw()) };
    await pickView('table');
    R.chk.offBack = !on() && vis(sw()) && getComputedStyle(q('#resultsTable')).visibility !== 'hidden';
    // (round O) the Cards segment open, then no reason left for it (no pick, no default, no ask): hidden, closed
    q('#sbCardsOpen').click(); await sleep(80); var wasOpen = segOpen();
    localStorage.removeItem('penumbra_column_prefs'); C().setReport(null); await sleep(150);
    R.chk.segClosesHidden = wasOpen && !vis(segEl()) && !segOpen();
    R.info.segClose = { was: wasOpen, shown: vis(segEl()), open: segOpen() };
  };
  S.cviewer = async function () {
    R.chk.noForm = !q('#viewOptionCards') && !window.penumbra_vars.canEditReport;
    R.info.viewer = [!!q('#viewOptionCards'), !!q('#view-options-tab'), window.penumbra_vars.canEditReport, window.penumbra_vars.isAdmin];
    R.chk.switchShown = vis(sw());
    await pickView('cards');
    var sl = slots();
    R.chk.cards = on() && cards().length === 200 && !!sl && sl.title === 'V_NAME';
    // (round N) Configure cards for a viewer: no report default to make or remove; a pick is the viewer's own
    C().openConfig(); await until(cfgShown, 3000);
    R.chk.viewerWindow = cfgShown() && !cbtn('pnb-ccfg-default') && !cbtn('pnb-ccfg-editor') && cbtn('pnb-ccfg-reset').disabled && /a change is kept for you|a change makes them your own/.test(text(q('#pnbCcfgSub')));   // (cfix)
    setSel('pnbCcfgTitle1', 'V_STATUS'); await sleep(200);
    R.chk.viewerPick = slots().title === 'V_STATUS' && !!mine() && mine().own === 1 && mine().title === 'V_STATUS' && !cbtn('pnb-ccfg-reset').disabled;
    R.info.viewerPref = mine();
  };
  S.cguess = async function () {
    // H_NUM (a plain number) shown BEFORE V_AMOUNT (money): the big number is still the money column
    await pickView('cards');
    var sl = slots(); R.info.slots = sl; R.info.shown = qa('#tableHeader th').filter(function (t) { return t.style.display !== 'none'; }).map(function (t) { return t.getAttribute('data-colname'); });
    R.chk.moneyOverNumber = !!sl && sl.big === 'V_AMOUNT' && R.info.shown.indexOf('H_NUM') < R.info.shown.indexOf('V_AMOUNT') && R.info.shown.indexOf('H_NUM') > 0;
    R.chk.fieldsNext = !!sl && same(sl.fields, ['V_NAME', 'H_NUM', 'V_DATE']);
  };
  // (pvtiles) the pivot as tiles: read against #pivotResultTable's own rows
  function pvT() { return q('#pivotResultTable'); }
  function pvShownRows() { return qa('#pivotResultTable tbody tr').filter(function (tr) { return tr.style.display !== 'none'; }); }
  function pvCellText(td) { var c = td.cloneNode(true); qa('.pivot-collapse-toggle, .journal-pvnote-btn, .pivot-other-count, .sort-icon, .col-sort-icon', c).forEach(function (x) { x.parentNode.removeChild(x); }); return text(c); }
  S.pcoff = async function () {
    R.chk.pivotShown = vis(q('#pivot-output-container')) && !!pvT();
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.switchShownInPivot = vis(sw()) && on() && C().state() && C().state().pivot === true;
    var rows = pvShownRows(), cs = cards(), foot = q('#pivotResultTable tfoot tr');
    R.chk.tilesCount = cs.length === rows.length + 1 && cs.length > 5;
    var t0 = cs[cs.length - 1];   // (gtlast, 2026-11-05) the Grand Total the last tile, as the pivot table has it
    R.chk.totalLast = !!t0 && t0.classList.contains('is-total') && !cs[0].classList.contains('is-total') && qa('#pnbCardsHost .pnb-card.is-total').length === 1
      && cs.slice(0, -1).every(function (c, i) { return c.getAttribute('data-row') === String(i); }) && t0.getAttribute('data-row') === String(cs.length - 1);
    R.chk.totalTile = t0.classList.contains('is-total') && /Grand Total/.test(text(q('.pnb-card-title', t0))) && text(q('.pnb-card-bigval', t0)) === pvCellText(q('td[data-grand-total]', foot)) && qa('.pnb-card-pvfields dd', t0).length === qa('td[data-col-key]', foot).length;
    // the first leaf row: its own label cell (the leaf level) is the title, the row key's parents the subtitle
    var tr = rows.filter(function (r) { return r.hasAttribute('data-pivot-row'); })[0], ti = rows.indexOf(tr), tile = cs[ti];   // (gtlast) no total ahead of it
    var labels = qa('td[data-row-field]', tr).map(pvCellText).filter(Boolean), parts = tr.getAttribute('data-pivot-row').split('|||');
    R.chk.tileTitle = !!tile && text(q('.pnb-card-title', tile)) === labels[labels.length - 1] && text(q('.pnb-card-sub', tile)) === parts.slice(0, -1).join(' > ') && parts.length === 2;
    var tot = q('td.pivot-grand-total[data-row-key]', tr);
    R.chk.tileBig = !!tot && text(q('.pnb-card-bigval', tile)) === pvCellText(tot) && text(q('.pnb-card-big small', tile)) === 'Total';
    var vals = qa('td[data-col-key]', tr).filter(function (td) { return !td.classList.contains('pivot-grand-total'); });
    var dts = qa('.pnb-card-pvfields dt', tile).map(text), dds = qa('.pnb-card-pvfields dd', tile).map(text);
    R.chk.tileFields = vals.length === 3 && same(dts, vals.map(function (td) { return td.getAttribute('data-col-key'); })) && same(dds, vals.map(pvCellText));
    R.info.pv = [rows.length, cs.length, labels, parts, dts, dds];
    // fold the first group (the pivot's own toggle): its leaves hide, its summary row shows, the tiles follow
    var tog = q('#pivotResultTable tbody .pivot-collapse-toggle'), before = cs.length;
    // (2026-12-07, pvonce) ...once: the tiles put in again by the frame after were a second draw of the same pivot
    var drew = 0, host = q('#pnbCardsHost'), seen = new MutationObserver(function (ms) {
      if (ms.some(function (m) { return Array.prototype.some.call(m.addedNodes, function (n) { return n.nodeType === 1 && (n.matches('.pnb-card') || !!n.querySelector('.pnb-card')); }); })) drew++;
    });
    if (host) seen.observe(host, { childList: true, subtree: true });
    if (tog) tog.click();
    await until(function () { return cards().length !== before; }, 4000); await sleep(200);
    seen.disconnect();
    R.info.drew = drew;
    R.chk.foldOnce = drew === 1;
    var shownNow = pvShownRows();
    R.chk.foldFollowed = !!tog && cards().length === shownNow.length + 1 && cards().length < before && shownNow.some(function (r) { return r.classList.contains('pivot-group-summary-row'); })
      && cards().some(function (c) { return /\(\d+ items\)/.test(text(q('.pnb-card-title', c))); });
    R.info.fold = [before, cards().length, shownNow.length];
    var gtc0 = cards()[cards().length - 1];
    if (gtc0) { C().openDetails(gtc0); await until(detOpen, 3000); await sleep(150); }
    var at0 = C().details().at, tog2 = q('#pivotResultTable tbody .pivot-collapse-toggle');
    if (tog2) tog2.click();
    await until(function () { return cards().length !== shownNow.length + 1; }, 4000); await sleep(400);
    R.info.follow = [at0, C().details().at, cards().length, detTitle()];
    R.chk.totalFollows = !!gtc0 && !!tog2 && detOpen() && /Grand Total/.test(detTitle() || '') && C().details().at === cards().length - 1 && C().details().at > at0;
    if (detOpen()) { q('#pnbCardDetails .pnb-cdet-close').click(); await sleep(150); }
    var tog3 = q('#pivotResultTable tbody .pivot-collapse-toggle');
    if (tog3) { tog3.click(); await until(function () { return cards().length === shownNow.length + 1; }, 4000); await sleep(250); }   // folded again for the steps after
    if (P.get('shot')) { if (tog) tog.click(); await sleep(400); if (P.get('theme')) { var th0 = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (th0) applyTheme(th0); } window.scrollTo(0, 0); await sleep(300); return; }   // the tiles, for the screenshot
    // (pvtext, the user) a real click on a value's white space: the tile's details, never its breakdown; on its text: the breakdown
    function realClick(el, x, y) { var ev = new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, button: 0, clientX: x, clientY: y }); el.dispatchEvent(ev); return ev; }
    var tdd = q('.pnb-card:not(.is-total) .pnb-card-pvfields dd[data-pvc]'), ttr = tdd ? textRect(tdd) : null, tbx = tdd ? tdd.getBoundingClientRect() : null;
    var wideOk = !!ttr && tbx.right - 2 > ttr.right + 6;
    if (wideOk) realClick(tdd, Math.min(tbx.right - 2, ttr.right + 24), (ttr.top + ttr.bottom) / 2);
    var wOpen = await until(detOpen, 1500), wDrill = !!q('.infobox-overlay, .modal-prompt-overlay');
    R.chk.drillWhiteCard = wideOk && wOpen && !wDrill;
    if (detOpen()) { q('#pnbCardDetails .pnb-cdet-close').click(); await sleep(120); }
    tdd = q('.pnb-card:not(.is-total) .pnb-card-pvfields dd[data-pvc]'); ttr = tdd ? textRect(tdd) : null;
    if (ttr) realClick(tdd, (ttr.left + ttr.right) / 2, (ttr.top + ttr.bottom) / 2);
    var tOpen = await until(function () { return !!q('.infobox-overlay, .modal-prompt-overlay'); }, 4000);
    R.chk.drillTextReal = !!ttr && tOpen && !detOpen();
    R.info.pvtext = { wide: wideOk, text: ttr, box: tbx ? [tbx.left, tbx.right] : null, wOpen: wOpen, wDrill: wDrill, tOpen: tOpen };
    qa('.infobox-overlay .close-lightbox, .infobox-overlay button').forEach(function (b) { if (/close/i.test(b.textContent + ' ' + (b.getAttribute('aria-label') || '') + ' ' + b.className)) b.click(); });
    await until(function () { return !q('.infobox-overlay, .modal-prompt-overlay'); }, 2000);
    // a value's click = its cell's click: the pivot's breakdown opens (a script's click, no pointer: the whole value)
    var dd = q('.pnb-card:not(.is-total) .pnb-card-pvfields dd[data-pvc]');
    if (dd) dd.click();
    var opened = await until(function () { return !!q('.infobox-overlay, .modal-prompt-overlay'); }, 4000);
    R.chk.drillForward = !!dd && opened;
    qa('.infobox-overlay .close-lightbox, .infobox-overlay button').forEach(function (b) { if (/close/i.test(b.textContent + ' ' + (b.getAttribute('aria-label') || '') + ' ' + b.className)) b.click(); });
    await sleep(200);
    q('#exitPivotModeBtn').click();
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === false; }, 8000);
    R.chk.backAfterExit = vis(sw()) && on() && cards().length === shownRows().length && cards().length > 0 && !vis(q('#pivot-output-container'));
    // (the exit empties #pivot-output-container: a re-entry needs the builder, which this harness has not got)
    if (P.get('shot') && P.get('theme')) { var th = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (th) applyTheme(th); await sleep(300); }
  };
  S.gcards = async function () {
    // (cband, 2026-11-01, the user: "it should be able to work fine in the existing stacked") the cards sit in the grouped
    // view's own bands: the view inside the host and on screen, no bands of the cards' own, each leaf band's grid holding
    // its rows' cards, the heads and summaries the table's (on screen), the band's table laid out out of sight, sticky heads
    await until(function () { return on() && qa('#groupedResultsContainer .pnb-cards-inband').length > 0; }, 10000); await sleep(150);
    var leaves = qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !w.classList.contains('group-grand-total'); });
    var gc = q('#groupedResultsContainer'), gcs = getComputedStyle(gc);
    R.chk.grouped = leaves.length >= 5 && window.jQuery('#groupedResultsContainer').is(':visible');
    R.chk.inBands = !!gc.closest('#pnbCardsHost') && gcs.visibility === 'visible' && gcs.position !== 'absolute' && document.body.classList.contains('pnb-cards-inband') && qa('#pnbCardsHost .pnb-cards-grp').length === 0;
    var perGroup = true, heads = true, aggSeen = 0, aggsShown = true, total = 0;
    leaves.forEach(function (w) {
      var g = q(':scope > .group-content > .pnb-cards-inband', w), hdr = q(':scope > .group-header', w), agg = hdr ? q('.group-agg-summary', hdr) : null;
      var rows = qa(':scope > .group-content > table > tbody > tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); });
      var cs = g ? qa('.pnb-card', g) : []; total += cs.length;
      if (!g || cs.length !== rows.length || !same(cs.map(function (c) { return parseInt(c.getAttribute('data-row'), 10); }), rows.map(rowIdx))) perGroup = false;
      if (!hdr || !vis(hdr) || getComputedStyle(hdr).visibility !== 'visible' || !text(q('.group-name', hdr))) heads = false;
      if (agg) { aggSeen++; if (!vis(agg) || getComputedStyle(agg).visibility !== 'visible') aggsShown = false; }
    });
    R.chk.bandCards = leaves.length > 0 && perGroup;
    R.chk.totalCards = total === 300 && cards().length === 300;
    R.chk.bandHeads = leaves.length > 0 && heads;
    R.chk.bandAggs = aggSeen > 0 && aggsShown;
    var tb = q(':scope > .group-content > table', leaves[0]), tcs = tb ? getComputedStyle(tb) : null, h0 = q(':scope > .group-header', leaves[0]);
    R.chk.bandTableHidden = !!tcs && tcs.visibility === 'hidden' && tcs.position === 'absolute' && window.jQuery(tb).is(':visible');   // (laid out: the exports read :visible)
    R.chk.headSticky = !!h0 && getComputedStyle(h0).position === 'sticky';
    // a band grows to its cards (main.css's 425px scroll box is the table's): the first band's 27 cards, no scroller
    var bx = q(':scope > .group-content', leaves[0]), bg = bx ? q(':scope > .pnb-cards-inband', bx) : null, bxs = bx ? getComputedStyle(bx) : null;
    R.info.grow = bg ? { maxH: bxs.maxHeight, ovY: bxs.overflowY, box: Math.round(bx.getBoundingClientRect().height), grid: Math.round(bg.getBoundingClientRect().height) } : null;
    R.chk.bandGrows = !!bg && bxs.maxHeight === 'none' && bxs.overflowY === 'visible' && bg.getBoundingClientRect().height > 425 && bx.getBoundingClientRect().height >= bg.getBoundingClientRect().height;
    R.info.g = { leaves: leaves.length, aggSeen: aggSeen, total: total, gc: [gcs.visibility, gcs.position], inHost: !!gc.closest('#pnbCardsHost'), tb: tcs ? [tcs.visibility, tcs.position] : null, sticky: h0 ? getComputedStyle(h0).position : null };
    // a stale grid in a folded band (a snapshot comparison's saved HTML brings old ones back): gone at the next draw
    var lw = leaves[leaves.length - 1], lh = q(':scope > .group-header', lw);
    lh.click(); await until(function () { return !lw.classList.contains('open'); }, 4000); await sleep(150);
    var lbox = q(':scope > .group-content', lw), fake = document.createElement('div');
    fake.className = 'pnb-cards-grid pnb-cards-inband'; fake.innerHTML = '<div class="pnb-card" data-row="0"></div>'; lbox.insertBefore(fake, lbox.firstChild);
    C().redraw(); await sleep(200);
    R.chk.staleGone = !fake.isConnected && !q('.pnb-cards-inband', lw) && cards().length === total - qa(':scope > .group-content > table > tbody > tr', lw).length;
    lh.click(); await until(function () { return lw.classList.contains('open') && !!q(':scope > .group-content > .pnb-cards-inband', lw); }, 4000); await sleep(150);
    await runSearch('Alpha');
    var keptN = function () { return qa('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length; };
    await until(function () { return keptN() < 300 && cards().length === keptN(); }, 8000);
    R.chk.searched = keptN() > 0 && keptN() < 300 && cards().length === keptN();
    R.info.searched = [keptN(), cards().length];
    if (P.get('shot') && P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(300); }
  };
  // (gfold) the bands fold as the table's: the wrappers' .open is the truth; a card band mirrors it
  function wrappers() { return qa('#groupedResultsContainer .group-wrapper').filter(function (w) { return !w.classList.contains('group-grand-total'); }); }
  // (cband, 2026-11-01) the bands are the grouped view's own (Stacked draws the cards into them): a band = a shown wrapper,
  // its toggle = its head's NAME (main.js's disclosure button: tabindex, role, aria-expanded; wcagser 2026-11-06: the head
  // itself is no button any more), shut = folded
  function grps() { return qa('#groupedResultsContainer .group-wrapper').filter(function (w) { return !w.classList.contains('group-grand-total') && !w.classList.contains('search-hidden') && w.getClientRects().length > 0; }); }
  function tog(i) { var g = grps()[i]; return g ? q(':scope > .group-header .group-name', g) : null; }
  // (wcagser) main.js writes the name's aria-expanded at once: the cards drawn (or gone) say the cards' redraw has run, as
  // the head's own aria-expanded (the redraw's) used to
  function openOf(g) { var h = g ? q(':scope > .group-header .group-name', g) : null; return !!h && g.classList.contains('open') && h.getAttribute('aria-expanded') === 'true' && !!q('.pnb-card', g); }
  function shut(g) { var h = g ? q(':scope > .group-header .group-name', g) : null; return !!h && !g.classList.contains('open') && h.getAttribute('aria-expanded') === 'false' && !q('.pnb-card', g); }
  // (wcagser) a key as the browser sends it: main.js's band handler reads e.which (jQuery: keyCode)
  function keyC(el, k, code) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, keyCode: code, which: code, bubbles: true, cancelable: true })); }
  function gname(g) { return g ? text(q(':scope > .group-header .group-name', g)) : null; }
  S.gcoll = async function () {
    await until(function () { return on() && grps().length > 0; }, 10000);
    var ws = wrappers(), n = ws.length;
    R.chk.bandsOpen = n >= 5 && grps().length === n && ws.every(function (w) { return w.classList.contains('open'); }) && grps().every(openOf) && cards().length === 300;
    tog(0).click(); await until(function () { return shut(grps()[0]); }, 4000);
    var g0 = grps()[0], w0 = ws[0];
    R.chk.bandClick = !w0.classList.contains('open') && shut(g0) && qa('.pnb-card', g0).length === 0 && tog(0).getAttribute('aria-expanded') === 'false' && cards().length === 300 - qa('tbody tr', w0).length;
    R.info.fold = [w0.className, cards().length, qa('tbody tr', w0).length];
    tog(0).click(); await until(function () { return openOf(grps()[0]); }, 4000);
    R.chk.bandAgain = ws[0].classList.contains('open') && openOf(grps()[0]) && cards().length === 300;
    tog(1).focus(); keyC(tog(1), 'Enter', 13); await until(function () { return !ws[1].classList.contains('open'); }, 4000); await sleep(150);
    R.chk.bandKey = !ws[1].classList.contains('open') && shut(grps()[1]) && tog(1).getAttribute('aria-expanded') === 'false';
    R.chk.focusKept = document.activeElement === tog(1);
    q('#collapseAllGroups').click(); await until(function () { return cards().length === 0 && grps().every(shut); }, 4000);
    R.chk.collapseAll = ws.every(function (w) { return !w.classList.contains('open'); }) && grps().length === n && grps().every(shut) && cards().length === 0;
    q('#expandAllGroups').click(); await until(function () { return cards().length === 300; }, 4000);
    R.chk.expandAll = ws.every(function (w) { return w.classList.contains('open'); }) && grps().every(openOf) && cards().length === 300;
    // fold band 2 here, go to the table and back: the table shows it folded (one state), the cards draw it folded again
    tog(2).click(); await until(function () { return !ws[2].classList.contains('open'); }, 4000);
    await pickView('table');
    var tableFolded = !ws[2].classList.contains('open') && ws[0].classList.contains('open');
    // (cband) the table: the grouped view back where index.php has it, no grids, no heads made buttons, the body class gone
    var tableHome = !q('#groupedResultsContainer').closest('#pnbCardsHost') && !qa('.pnb-cards-inband, .pnb-cards-bandmore, .pnb-cards-bandhead').length && !document.body.classList.contains('pnb-cards-inband');
    await pickView('cards');
    R.chk.keptAcrossViews = tableFolded && shut(grps()[2]) && !shut(grps()[0]) && cards().length === 300 - qa('tbody tr', ws[2]).length;
    R.chk.tableHome = tableHome;
    if (P.get('shot')) { tog(0).click(); await sleep(300); window.scrollTo(0, 0); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); } await sleep(300); }
  };
  S.gncoll = async function () {
    await until(function () { return on() && grps().length > 0; }, 10000);
    var branches = wrappers().filter(function (w) { return w.classList.contains('group-branch'); }), leaves = wrappers().filter(function (w) { return w.classList.contains('group-leaf'); });
    R.chk.nested = branches.length >= 5 && leaves.length > branches.length && grps().length === branches.length + leaves.length;
    var b0 = branches[0], gi0 = grps().indexOf(grps().filter(function (g) { return g.getAttribute('data-group-path') === b0.getAttribute('data-group-path'); })[0]);
    var inner = qa('.group-wrapper', b0).length, before = grps().length;
    tog(gi0).click(); await until(function () { return !b0.classList.contains('open'); }, 4000); await sleep(150);
    R.chk.branchFolds = !b0.classList.contains('open') && grps().length === before - inner && qa('.pnb-card', grps()[gi0]).length === 0 && shut(grps()[gi0]);
    R.info.nested = [branches.length, leaves.length, inner, before, grps().length];
    tog(gi0).click(); await until(function () { return openOf(b0) && grps().length === before; }, 4000); await sleep(150);   // (cband) the cards' redraw marks the head: drawn then
    var l0 = leaves[0], gl = grps().indexOf(grps().filter(function (g) { return g.getAttribute('data-group-path') === l0.getAttribute('data-group-path'); })[0]), total = cards().length;
    tog(gl).click(); await until(function () { return !l0.classList.contains('open'); }, 4000); await sleep(150);
    R.chk.leafFolds = !l0.classList.contains('open') && qa('.pnb-card', grps()[gl]).length === 0 && cards().length === total - qa('tbody tr', l0).length && grps().length === before;
  };
  // (glist) the List layout: the picked group's cards alone, every band drawn, a band picks
  function GL() { return window.Penumbra && window.Penumbra.groupList; }
  function pathOf(w) { return w.getAttribute('data-group-path'); }
  function grpOf(w) { return grps().filter(function (g) { return g.getAttribute('data-group-path') === pathOf(w); })[0]; }
  function cardsOnlyIn(w) {   // every drawn card sits under the wrapper's own band (a branch: its leaves' bands)
    var all = cards(), inside = qa('.pnb-card', grpOf(w));
    return all.length > 0 && inside.length === all.length && inside.length === qa('tbody tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length;
  }
  // (cardlist) the List layout: its own frame on screen (the list, the total, the picked group's band), the host
  // PARKED in the picked group's box, the box's table laid out out of sight; the list's own pick moves the host
  function selW() { return wrappers().filter(function (w) { return w.classList.contains('pnb-gl-sel'); })[0] || null; }
  function boxOf(w) { return w ? q(':scope > .group-content', w) : null; }
  function keptRows(w) {   // the rows a picked group shows (a branch: every group under it the search keeps)
    var ls = w.classList.contains('group-leaf') ? [w] : qa('.group-wrapper.group-leaf', w), out = [];
    ls.forEach(function (l) { qa(':scope > .group-content > table > tbody > tr', l).forEach(function (tr) { if (!tr.classList.contains('search-hidden')) out.push(tr); }); });
    return out;
  }
  function cardsAre(w) { var rs = keptRows(w); return rs.length > 0 && same(cardRows(), rs.map(rowIdx)); }
  function parkedIn(w) { var b = boxOf(w), h = host(); return !!b && !!h && h.parentNode === b && vis(h); }
  function glItem(path) { return qa('#pnbGroupList .pnb-gl-item').filter(function (i) { return i.getAttribute('data-path') === path; })[0] || null; }
  S.ggcards = async function () {
    await until(function () { return on() && document.body.classList.contains('pnb-gl-on') && cards().length > 0 && !!selW(); }, 10000);
    await until(function () { return parkedIn(selW()); }, 3000);
    var ws = wrappers().filter(function (w) { return w.classList.contains('group-leaf'); }), st = GL() && GL().state(), w0 = selW();
    R.chk.listOn = !!st && st.on === true && !!st.selPath && document.body.classList.contains('pnb-gl-on');
    // (live drew only the picked group's cards too, under bands of its own: this one holds there)
    R.chk.onePicked = !!w0 && cardsAre(w0) && cards().length < 300;
    var gc = q('#groupedResultsContainer'), gl = q('#pnbGroupList'), gcs = getComputedStyle(gc), band = w0 ? q(':scope > .group-header', w0) : null, glr = gl ? gl.getBoundingClientRect() : null;
    R.chk.frameShown = gcs.visibility === 'visible' && gcs.position !== 'absolute' && vis(gl) && !!glr && glr.left >= 0 && glr.top >= 0 && getComputedStyle(gl).visibility === 'visible'
      && qa('#pnbGroupList .pnb-gl-item').length === ws.length && !!band && vis(band) && getComputedStyle(band).visibility === 'visible';
    R.chk.hostInBox = !!w0 && parkedIn(w0) && !!C().state() && C().state().list === true;
    R.chk.noBandsOfItsOwn = cards().length > 0 && qa('#pnbCardsHost .pnb-cards-grp, #pnbCardsHost .pnb-cards-grptoggle').length === 0;
    var tb = w0 ? q(':scope > .group-content > table', w0) : null, tcs = tb ? getComputedStyle(tb) : null;
    R.chk.tableHidden = !!tcs && tcs.visibility === 'hidden' && tcs.position === 'absolute' && window.jQuery(tb).is(':visible');   // (laid out: the exports read :visible)
    R.info.list = { groups: ws.length, items: qa('#pnbGroupList .pnb-gl-item').length, sel: st && st.selPath, cards: cards().length, gc: [gcs.visibility, gcs.position], hostIn: host() && host().parentNode ? host().parentNode.className : null, tb: tcs ? [tcs.visibility, tcs.position] : null };
    // a click on a list row picks its group: the host moves into that group's box
    var w2 = ws[2], it2 = glItem(pathOf(w2));
    if (it2) it2.click();
    await until(function () { return GL().state().selPath === pathOf(w2) && parkedIn(w2) && cardsAre(w2); }, 5000);
    R.chk.pickClick = !!it2 && GL().state().selPath === pathOf(w2) && parkedIn(w2) && cardsAre(w2) && !boxOf(w0).contains(host());
    // the list's own keys: Down picks the next group
    gl.focus(); key(gl, 'ArrowDown');
    await until(function () { return GL().state().selPath === pathOf(ws[3]) && parkedIn(ws[3]) && cardsAre(ws[3]); }, 5000);
    R.chk.pickKey = GL().state().selPath === pathOf(ws[3]) && parkedIn(ws[3]) && cardsAre(ws[3]);
    R.info.pickKey = [GL().state().selPath, pathOf(ws[3])];
    // the list's API (the jump to a band's note)
    GL().selectGroup(ws[1]);
    await until(function () { return parkedIn(ws[1]) && cardsAre(ws[1]); }, 5000);
    R.chk.listPick = GL().state().selPath === pathOf(ws[1]) && parkedIn(ws[1]) && cardsAre(ws[1]);
    // the grouped view rebuilt under the parked host (its box replaced): parked again in the new box
    var path1 = pathOf(ws[1]);
    window.__HC.rgv();
    await until(function () { var w = selW(); return !!w && pathOf(w) === path1 && parkedIn(w) && cardsAre(w); }, 6000);
    var wr = selW();
    R.chk.rebuildParks = !!wr && wr !== ws[1] && pathOf(wr) === path1 && parkedIn(wr) && cardsAre(wr) && qa('[id="pnbCardsHost"]').length === 1;
    // the grouped view's saved HTML put back (a snapshot comparison closing): never a second host
    var realHost = host(), $gc = window.jQuery('#groupedResultsContainer'); $gc.html($gc.html());
    await sleep(30);   // (the container's observer first: until() would read the copy itself)
    // (the host found must be the real one, parked again - never the copy the HTML brought back)
    await until(function () { var w = selW(); return qa('[id="pnbCardsHost"]').length === 1 && host() === realHost && !!w && parkedIn(w) && cards().length === keptRows(w).length; }, 6000);
    var wh = selW();
    R.chk.restoreNoCopy = qa('[id="pnbCardsHost"]').length === 1 && host() === realHost && !!wh && parkedIn(wh) && cards().length === keptRows(wh).length;
    R.info.restore = { hosts: qa('[id="pnbCardsHost"]').length, sel: wh ? pathOf(wh) : null, cards: cards().length };
    window.__HC.rgv();   // (the real grouped view back: the rows the cards read again)
    await until(function () { var w = selW(); return !!w && parkedIn(w) && cardsAre(w); }, 6000);
    // Table <-> Cards: the host goes back to its place with the table; back to the cards, into the same group's box
    var hostEl0 = host();
    opt('table').click();
    var homeNow = !!hostEl0 && hostEl0.isConnected && !hostEl0.closest('#groupedResultsContainer') && hostEl0.hidden;   // (at once: the switch itself takes it home)
    await until(function () { return !on(); }, 8000); await sleep(120);
    var hs = selW(), ht = hs ? q(':scope > .group-content > table', hs) : null;
    var homeOk = homeNow && !!host() && !host().closest('#groupedResultsContainer') && host().hidden && !!ht && getComputedStyle(ht).visibility === 'visible' && getComputedStyle(ht).position !== 'absolute';
    await pickView('cards');
    await until(function () { var w = selW(); return !!w && parkedIn(w) && cardsAre(w); }, 5000);
    var wk = selW();
    R.chk.keptAcrossViews = homeOk && !!wk && pathOf(wk) === path1 && parkedIn(wk) && cardsAre(wk);
    R.info.views = { homeOk: homeOk, sel: wk ? pathOf(wk) : null };
    if (P.get('shot') && P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(300); }
  };
  S.gglnest = async function () {
    await until(function () { return on() && document.body.classList.contains('pnb-gl-on') && cards().length > 0 && !!selW(); }, 10000);
    var ws = wrappers(), st = GL() && GL().state();
    var branches = ws.filter(function (w) { return w.classList.contains('group-branch'); }), leaves = ws.filter(function (w) { return w.classList.contains('group-leaf'); });
    R.chk.listOn = !!st && st.on === true && branches.length >= 5 && leaves.length > branches.length;
    // a branch picked: every group under it as one run of cards, in its box; its groups out of sight
    var b1 = branches[1];
    GL().selectGroup(b1);
    await until(function () { return GL().state().selPath === pathOf(b1) && parkedIn(b1) && cardsAre(b1); }, 5000);
    var inner = qa('.group-wrapper.group-leaf', b1);
    R.chk.branchPick = GL().state().selPath === pathOf(b1) && parkedIn(b1) && cardsAre(b1) && inner.length > 1
      && inner.every(function (l) { return getComputedStyle(l).visibility === 'hidden'; }) && cards().length === keptRows(b1).length;
    R.info.nest = [branches.length, leaves.length, inner.length, cards().length, keptRows(b1).length];
    // ...then one of its groups
    var l0 = inner[0];
    GL().selectGroup(l0);
    await until(function () { return GL().state().selPath === pathOf(l0) && parkedIn(l0) && cardsAre(l0); }, 5000);
    R.chk.leafPick = GL().state().selPath === pathOf(l0) && parkedIn(l0) && cardsAre(l0) && cards().length < keptRows(b1).length;
  };
  // (csize) sizes and the phone default
  function sizeSel() { return q('#pnbCardsSize'); }
  // (cardsweep3) no cap: "n of <the columns the report shows>" (a hidden one counts once ticked)
  function ofShown(n) { return n + ' of ' + qa('#pnbCcfgFields input').filter(function (b) { return b.checked || !b.hasAttribute('data-hid'); }).length; }
  function pickSize(v) { var s = sizeSel(); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }
  function parts() { return { fields: qa('#pnbCardsHost .pnb-card-fields').length, subs: qa('#pnbCardsHost .pnb-card-sub').length, meters: qa('#pnbCardsHost .pnb-card-meter').length, bigs: qa('#pnbCardsHost .pnb-card-big').length, pills: qa('#pnbCardsHost .pnb-card-pill').length }; }
  S.csize = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var st = C().state();
    R.chk.authorDefault = !!st && st.size === 'large' && host().classList.contains('is-large') && !host().classList.contains('is-compact') && C().size() === 'large';
    R.chk.sizeControl = vis(sizeSel()) && sizeSel().value === 'large' && qa('option', sizeSel()).map(function (o) { return o.value; }).join(',') === 'compact,standard,large,xl';   // (cxl) Extra large after Large
    var before = parts(); R.info.before = before;
    pickSize('compact'); await until(function () { return C().state() && C().state().size === 'compact'; }, 4000);
    R.chk.viewerCompact = host().classList.contains('is-compact') && !host().classList.contains('is-large') && C().size() === 'compact' && sizeSel().value === 'compact' && cards().length === 200;
    var p = parts(); R.info.compact = p;
    R.chk.compactParts = p.fields === 0 && p.subs === 0 && p.meters === 0 && p.bigs === 200 && p.pills === 0 && before.fields === 200;
    R.chk.prefSize = (prefs().lrfix || {}).size === 'compact';
    pickSize('standard'); await until(function () { return C().state() && C().state().size === 'standard'; }, 4000);
    R.chk.backToStandard = !host().classList.contains('is-compact') && !host().classList.contains('is-large') && parts().fields === 200 && (prefs().lrfix || {}).size === 'standard';   // (cardsweep3) the report is saved Large: Medium is a pick
    // (round N) Configure cards: its size list is the viewer's size; an editor's default carries it, Standard drops the key
    var b1 = bsoCards();
    C().openConfig(); await until(cfgShown, 3000);
    var s0 = q('#pnbCcfgSize').value;
    setSel('pnbCcfgSize', 'xl'); await sleep(100); var px = (prefs().lrfix || {}).size;
    var b2 = bsoCards();   // (cfix) an editor's Save writes the size shown
    setSel('pnbCcfgSize', 'standard'); await sleep(100); var b3 = bsoCards();
    R.chk.formSize = !!b1 && b1.size === undefined && s0 === 'standard' && px === 'xl' && !!b2 && b2.size === 'xl' && !!b3 && b3.size === undefined;   // (cfix) b1: Standard is shown
    R.info.form = [b1, s0, px, b2, b3];
    C().closeConfig();
    if (P.get('shot')) { pickSize(P.get('size') || 'compact'); await sleep(300); }
  };
  S.cszvlA = async function () {
    await pickView('cards');
    C().setSize('compact'); await sleep(150);
    var b = window.PenumbraViewLink.build(); R.info.token = b.token;
    var d = window.PenumbraViewLink.decode(b.token);
    R.chk.carriesCz = !!d && d.cv === 1 && d.cz === 'compact' && b.view.cz === 'compact';
    R.chk.describedCz = (window.PenumbraViewLink.describe(b) || []).some(function (x) { return /shown as small cards/.test(x); });
    C().setSize('standard'); await sleep(150);
    var b2 = window.PenumbraViewLink.build();
    R.chk.noCzStandard = b2.view.cv === 1 && b2.view.cz === undefined;
  };
  S.cszvlB = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.bootsCompact = on() && C().size() === 'compact' && host().classList.contains('is-compact') && parts().fields === 0 && window.PenumbraViewLink.active();
    R.chk.prefUntouched = (prefs().lrfix || {}).size === undefined && (prefs().lrfix || {}).view === undefined;
  };
  S.cnarrowA = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.narrowOpensCards = on() && cards().length === 200 && window.innerWidth < 600 && C().view() === 'cards' && (prefs().lrfix || {}).view === undefined;
    R.info.narrow = [window.innerWidth, on(), (prefs().lrfix || {}).view];
  };
  S.cnarrowT = async function () {
    await sleep(1500);
    R.chk.tableChoiceWins = !on() && window.innerWidth < 600 && (!C() || C().view() === 'table') && (prefs().lrfix || {}).view === 'table';
    R.info.narrow = [window.innerWidth, on(), (prefs().lrfix || {}).view];
  };
  // (round N) no report setup on a phone: the table (cards are every report's option now, the phone default is not)
  S.cnarrowN = async function () {
    await sleep(1500);
    R.chk.noDefaultTable = !on() && window.innerWidth < 600 && !!C() && C().view() === 'table' && (prefs().lrfix || {}).view === undefined;
    R.info.narrow = [window.innerWidth, on(), (prefs().lrfix || {}).view];
  };
  var PICKS = { title: 'V_NAME', sub: ['V_ID'], big: 'H_AMT', pill: 'V_STATUS', bar: 'H_NUM', fields: ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE'] };
  function bsoCards() { var st = window.__HC.bso(); return st && st.viewOptions ? st.viewOptions.cards : undefined; }
  // ---- (round N, ccfg) Configure cards: the window ----------------------------------------------------------
  function cfg() { return q('#pnbCardsConfig'); }
  function cfgShown() { var el = cfg(); return !!el && el.style.display === 'flex' && document.body.classList.contains('pnb-ccfg-open'); }
  function cchip(name) { return q('#pnbCcfgFields input[value="' + name + '"]'); }
  function cbtn(cls) { return cfg() ? q('.' + cls, cfg()) : null; }
  function mine() { return (prefs().lrfix || {}).cards; }
  function ctrlShiftL() { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'L', code: 'KeyL', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); }
  // an editor on a report with no card setup: Settings > Cards opens the window (the cards behind it), the picks are
  // drawn and kept as the editor's own (never the report's); the size; Use as the report's default (the editor's own
  // goes), Remove the report's default; Escape, Ctrl+Shift+L, a card's menu and the table's Show as cards list
  S.cauth = async function () {
    R.chk.switchHidden = !vis(sw()) && !on();
    // (round P, the user) Settings > Cards is gone (the panel's columns section still lifted here); Quick actions' way in
    R.chk.sectionGone = !lay() && !q('#spCardConfigBtn') && !!q('.sp-columns-section') && C().canConfig() === true;
    C().openConfig(); await until(function () { return cfgShown() && on() && cards().length > 0; }, 4000); await sleep(150);
    R.chk.paletteOpens = cfgShown() && cfg().getAttribute('role') === 'dialog' && cfg().getAttribute('aria-modal') === 'true' && C().configOpen() === true;
    R.chk.cardsBehind = on() && cards().length === 200 && vis(sw());
    R.chk.focusFirst = document.activeElement === q('#pnbCcfgSize');
    var opts = qa('#pnbCcfgTitle1 option');
    R.chk.pickersListed = opts.length === 21 && opts[0].value === '' && opts[0].textContent === 'Automatic' && opts.some(function (o) { return o.value === 'V_NAME'; }) && opts.some(function (o) { return o.value === 'H_TEXT' && /hidden/.test(o.textContent); })
      && qa('#pnbCcfgPill option')[0].textContent === 'None' && qa('#pnbCcfgSize option').map(function (o) { return o.value; }).join(',') === 'compact,standard,large,xl' && q('#pnbCcfgSize').value === 'standard';
    // (2026-11-15) autofields (2026-11-14): with no fields chosen the automatic ones (three at most) are shown ticked,
    // and the count gives their number; "Automatic" is what None leaves.
    var auto0 = qa('#pnbCcfgFields input:checked').length;
    R.chk.chipsListed = qa('#pnbCcfgFields .pnb-cards-chip').length === 20 && auto0 >= 1 && auto0 <= 3 && text(q('#pnbCcfgFieldsCount')) === ofShown(auto0);
    R.chk.noDefaultYet = bsoCards() === undefined && cbtn('pnb-ccfg-reset').disabled && !cbtn('pnb-ccfg-default') && !cbtn('pnb-ccfg-editor') && /then Save the report/.test(text(q('#pnbCcfgSub')));   // (cfix)
    setSel('pnbCcfgTitle1', 'V_NAME'); setSel('pnbCcfgSub1', 'V_ID'); setSel('pnbCcfgBig', 'H_AMT'); setSel('pnbCcfgPill', 'V_STATUS'); setSel('pnbCcfgBar', 'H_NUM');
    // (2026-11-15) None first: the automatic fields are ticked (autofields), and a click on one would take it off
    var none0 = q('.pnb-ccfg-picknone[data-chips="pnbCcfgFields"]'); if (none0) none0.click(); await sleep(120);
    R.chk.chipsListed = R.chk.chipsListed && text(q('#pnbCcfgFieldsCount')) === 'Automatic';
    ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE'].forEach(function (n) { cchip(n).click(); });
    await sleep(250);
    R.chk.drawnPicks = same(slots(), PICKS); R.info.slots = slots();
    var pc = mine(); R.info.pref = pc;
    R.chk.keptAsPref = !!pc && pc.own === 1 && pc.title === 'V_NAME' && same(pc.sub, ['V_ID']) && pc.big === 'H_AMT' && pc.pill === 'V_STATUS' && pc.bar === 'H_NUM' && same(pc.fields, PICKS.fields) && !cbtn('pnb-ccfg-reset').disabled;
    R.chk.notReports = same(bsoCards(), PICKS) && /Not saved yet/.test(text(q('#pnbCcfgSub')));   // (cfix) an editor's Save writes the cards shown
    // (round R) twelve at most: eight more ticked, the rest wait; untick them, the four picks again
    var four = text(q('#pnbCcfgFieldsCount')), more = qa('#pnbCcfgFields input:not(:checked)').slice(0, 12);
    more.forEach(function (b) { b.click(); }); await sleep(150);
    var rest = qa('#pnbCcfgFields input:not(:checked)');
    R.info.limit = { four: four, now: text(q('#pnbCcfgFieldsCount')), rest: rest.length, off: rest.filter(function (b) { return b.disabled; }).length };
    R.chk.fieldLimit = /^4 of \d+$/.test(four) && more.length === 12 && text(q('#pnbCcfgFieldsCount')) === ofShown(16) && rest.length > 0 && rest.every(function (b) { return !b.disabled && !b.parentNode.classList.contains('is-full'); });   // (cardsweep3) no cap: the rest still take a tick   // (cfix) sixteen
    more.forEach(function (b) { b.click(); }); await sleep(150);
    R.chk.fieldLimit = R.chk.fieldLimit && text(q('#pnbCcfgFieldsCount')) === ofShown(4) && same(mine().fields, PICKS.fields);
    setSel('pnbCcfgSize', 'compact'); await until(function () { return host().classList.contains('is-compact'); }, 3000);
    R.chk.sizePick = C().size() === 'compact' && (prefs().lrfix || {}).size === 'compact' && sizeSel().value === 'compact';
    // an editor's Use as the report's default: the window's setup and size are the report's (saved with it), the editor's own go
    // (cfix) no Make default: Save writes the cards shown, the size too; after it (savedToReport) the editor's own copy goes
    var b = bsoCards(); R.info.bso = b;
    R.chk.makeDefault = same(b, Object.assign({}, PICKS, { size: 'compact' })) && /Not saved yet/.test(text(q('#pnbCcfgSub'))) && !cbtn('pnb-ccfg-editor');
    if (C().savedToReport) C().savedToReport(b); await sleep(250);
    R.chk.defaultClearsMine = !mine() && (prefs().lrfix || {}).size === undefined && same(slots(), PICKS) && C().size() === 'compact' && cbtn('pnb-ccfg-reset').disabled && !cbtn('pnb-ccfg-editor') && !cbtn('pnb-ccfg-nodefault') && /Everyone's cards/.test(text(q('#pnbCcfgSub')));
    // (cardsweep3) no Clear the default: the slots back at Automatic / None, no fields, Medium - a Save writes no setup
    ['pnbCcfgTitle1', 'pnbCcfgSub1', 'pnbCcfgSub2', 'pnbCcfgBig', 'pnbCcfgPill', 'pnbCcfgBar'].forEach(function (id) { setSel(id, ''); }); await sleep(150);
    q('.pnb-ccfg-picknone[data-chips="pnbCcfgFields"]', cfg()).click(); await sleep(150);
    setSel('pnbCcfgSize', 'standard'); await sleep(300);
    R.info.after = { bso: bsoCards(), slots: slots(), size: C().size() };
    R.chk.removeDefault = !!bsoCards() && Object.keys(bsoCards()).length === 0 && on() && slots().title === 'V_ID' && C().size() === 'standard' && q('#pnbCcfgSize').value === 'standard';
    // Escape closes the window (the cards stay); nothing behind it takes the key (the Report Tools console)
    var adm = localStorage.getItem('penumbra_admin_open');
    keyOn(q('#pnbCcfgTitle1'), 'Escape'); await sleep(150);
    R.chk.escCloses = !cfgShown() && C().configOpen() === false && on() && localStorage.getItem('penumbra_admin_open') === adm;
    // Ctrl+Shift+L opens it, and closes it
    ctrlShiftL(); await sleep(150); var o1 = cfgShown(); ctrlShiftL(); await sleep(150);
    R.chk.hotkeyToggles = o1 && !cfgShown();
    // a card's right-click menu: Configure cards...
    rclick(q('.pnb-card-title', cards()[2])); await sleep(100);
    var it = menu() ? q('.pnb-hm-item[data-act="cardConfig"]', menu()) : null;
    if (it) it.click(); await sleep(150);
    R.chk.menuOpens = !!it && cfgShown() && !menu();
    C().closeConfig();
    // the table's Show as cards list: Configure cards... (the cards come up behind the window)
    await pickView('table');
    rclick(td(shownRows()[1], 'V_NAME')); await sleep(80);
    var sub = await openSub('showCards'), ci = sub ? q('.pnb-hm-item[data-act="showCardsConfig"]', sub) : null;
    if (ci) ci.click(); await until(function () { return cfgShown() && on(); }, 3000);
    R.chk.tableMenuOpens = !!ci && cfgShown() && on();
    C().closeConfig();
  };
  // an editor on a report WITH a setup (its default): the switch, the table first on a desktop; the window shows the
  // report's picks and says so; the editor's change is their own; re-made the default; a re-run keeps it unsaved
  S.cauthB = async function () {
    R.chk.switchShown = vis(sw()) && !on();
    R.chk.roundTrip = same(bsoCards(), PICKS); R.info.bso = bsoCards();
    C().openConfig(); await until(function () { return cfgShown() && on(); }, 4000); await sleep(100);
    R.chk.editorLine = !cbtn('pnb-ccfg-editor') && !cbtn('pnb-ccfg-nodefault') && !cbtn('pnb-ccfg-default') && /Everyone's cards/.test(text(q('#pnbCcfgSub')));   // (cfix)
    R.chk.pickersShow = q('#pnbCcfgTitle1').value === 'V_NAME' && q('#pnbCcfgSub1').value === 'V_ID' && q('#pnbCcfgSub2').value === '' && q('#pnbCcfgBig').value === 'H_AMT' && q('#pnbCcfgPill').value === 'V_STATUS' && q('#pnbCcfgBar').value === 'H_NUM';
    R.chk.chipsShow = same(qa('#pnbCcfgFields input:checked').map(function (i) { return i.value; }), PICKS.fields) && text(q('#pnbCcfgFieldsCount')) === ofShown(4);   // (cfix) sixteen
    // the title and the subtitle back to Automatic / None: the editor's own setup, the report's untouched (V_ID is
    // guessed: no longer taken by the subtitle)
    setSel('pnbCcfgTitle1', ''); setSel('pnbCcfgSub1', ''); await sleep(200);
    // (cfix) the editor's own setup; Save would write it (the window says so), the report's untouched until then
    var b1 = bsoCards();
    R.chk.mineFirst = !!b1 && b1.title === undefined && b1.sub === undefined && b1.big === 'H_AMT' && same(C().report(), PICKS) && !!mine() && mine().own === 1 && mine().title === undefined && slots().title === 'V_ID' && slots().sub.length === 0 && /Not saved yet/.test(text(q('#pnbCcfgSub')));
    // saved (savedToReport, as main.js after a Save over the report): the report's setup now, the editor's own copy gone
    if (C().savedToReport) C().savedToReport(b1); await sleep(200);
    var b2 = bsoCards();
    R.chk.reedit = !!b2 && b2.title === undefined && b2.sub === undefined && b2.big === 'H_AMT' && same(b2.fields, PICKS.fields) && !mine() && slots().title === 'V_ID';
    R.info.reedit = [b1, b2, slots()];
    // Clear the default, then a re-run before the Save hands the saved setup back (formWins): the clearing stays; a state load replaces it
    // (cardsweep3) it was Clear the default's pending state: the editor's own unsaved change across a re-run now
    setSel('pnbCcfgTitle1', 'V_STATUS'); await sleep(200);
    C().setReport(PICKS, true); await sleep(100);
    var b3 = bsoCards();
    C().setReport(PICKS, false); await sleep(100);
    R.chk.pendingKept = !!b3 && b3.title === 'V_STATUS' && !!bsoCards() && bsoCards().title === 'V_STATUS' && same(C().report(), PICKS);
    R.info.pending = [b3, bsoCards()];
  };
  // a setup naming columns the query no longer returns: the guesses fill in; the window lists them, marked
  S.cauthM = async function () {
    await pickView('cards');
    R.chk.guessFallsBack = slots().title === 'V_ID';
    R.chk.keptField = same(slots().fields, ['V_DATE']);
    R.info.slots = slots();
    C().openConfig(); await until(cfgShown, 3000);
    var t = q('#pnbCcfgTitle1'), o = t.options[t.selectedIndex];
    R.chk.missingListed = t.value === 'GONE_COL' && /not in the results/.test(o.textContent);
    var ch = cchip('GONE2');
    R.chk.missingChip = !!ch && ch.checked && ch.parentNode.classList.contains('is-missing') && cchip('V_DATE').checked;
  };
  // (clbar) the brand bar on H_NUM with one 1e9 value, two 500s and a 0 on the page: every width the value's place
  S.cbarrank = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var rows = shownRows(), cs = cards(), hn = function (tr) { return Math.abs(parseFloat(tdText(tr, 'H_NUM'))); };
    function wOf(c) { var m = q('.pnb-card-meter', c); return m ? parseFloat(m.firstElementChild.style.width) : -1; }
    var ok = cs.length === 200 && rows.length === 200, bad = [];
    for (var i = 0; i < cs.length && ok; i++) { var v = hn(rows[i]), w = wOf(cs[i]), want = rankWant(rows, 'H_NUM', v); ok = Math.abs(w - want) < 0.2; if (!ok) bad = [i, v, w, want]; }
    R.chk.ranked = ok; R.info.bad = bad;
    R.chk.outlierFull = hn(rows[0]) === 1000000000 && Math.abs(wOf(cs[0]) - 100) < 0.2;
    R.chk.tiesEqual = hn(rows[1]) === 500 && hn(rows[2]) === 500 && wOf(cs[1]) === wOf(cs[2]) && wOf(cs[1]) > 0;
    R.chk.zeroEmpty = hn(rows[3]) === 0 && wOf(cs[3]) === 0;
    var ws = cs.map(wOf), wide = ws.filter(function (w) { return w >= 25; }).length;
    R.chk.spread = wide >= 120;   // a share of the 1e9 value would have drawn 199 bars under 0.1%
    var vals = rows.map(hn).sort(function (a, b) { return a - b; }), med = vals[Math.floor(vals.length / 2)], mi = rows.map(hn).indexOf(med);
    R.chk.medianHalf = mi >= 0 && Math.abs(wOf(cs[mi]) - 50) < 6;
    R.info.ws = [ws.slice(0, 6), med, mi, wide];
  };
  // (clbar) the view link carries the viewer's own card setup: built from the cards (none from a table link; cmsize: no
  // Open as cards any more), cleaned on read; cvlD opens the first link
  var T_SETUP = { title: 'V_STATUS', big: 'H_AMT', bar: 'H_NUM', sub: ['V_ID'], fields: ['V_DATE', 'V_LINK', 'H_TEXT', 'V_NAME', 'H_CODE'], own: 1, nolabels: 1 };
  S.cvlC = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    window.Penumbra.cardsHost.layoutSet(T_SETUP); C().redraw(); await sleep(250);
    R.chk.setupDrawn = same(slots(), { title: 'V_STATUS', sub: ['V_ID'], big: 'H_AMT', pill: null, bar: 'H_NUM', fields: T_SETUP.fields }) && !!q('.pnb-card-fields.is-nolabels', cards()[0]);
    var b = window.PenumbraViewLink.build(); R.info.token = b.token;
    var d = window.PenumbraViewLink.decode(b.token); R.info.cl = d && d.cl;
    R.chk.carriesSetup = !!d && d.cv === 1 && sameKeys(d.cl, T_SETUP) && sameKeys(b.view.cl, T_SETUP);
    R.chk.included = (b.included || []).indexOf('card setup') >= 0;
    R.chk.described = (window.PenumbraViewLink.describe(b) || []).some(function (x) { return /your card setup/.test(x); });
    await pickView('table');
    var b3 = window.PenumbraViewLink.build(), d3 = window.PenumbraViewLink.decode(b3.token);
    R.chk.noneOnTable = !!d3 && d3.cv === undefined && d3.cl === undefined;
    var dirty = tok({ v: 1, m: 'flat', o: 'none', cv: 1, cl: { own: true, title: '<img src=x>', sub: ['V_ID', 'V_NAME', 'V_DATE'], big: 42, pill: '', bar: 'h_num',
      fields: ['V_ID', 'V_NAME', 'V_DATE', 'V_LINK', 'V_STATUS', 'H_CODE', 'H_NUM', 'H_DATE', 'H_MONEY', 'H_AMT', 'H_TEXT', 'H_GROUP', 'H_NULL', 'H_HTML', 'V_AMOUNT', 'H_JSON', 'H_ENT', 'H_NL'], nolabels: true } });   // (cfix) eighteen sent
    var dd = window.PenumbraViewLink.decode(dirty); R.info.dirty = dd && dd.cl;
    R.chk.cleaned = !!dd && !!dd.cl && dd.cl.title === undefined && same(dd.cl.sub, ['V_ID', 'V_NAME']) && dd.cl.big === undefined && dd.cl.pill === undefined && dd.cl.bar === 'H_NUM' && dd.cl.fields.length === 18 && dd.cl.own === 1 && dd.cl.nolabels === 1;   // (cfix) sixteen
    var de = window.PenumbraViewLink.decode(tok({ v: 1, m: 'flat', o: 'none', cv: 1, cl: { pill: 'V_STATUS' } }));
    R.chk.emptyDropped = !!de && de.cl === undefined;   // a pill alone is no setup (as layoutSet keeps none)
    window.Penumbra.cardsHost.layoutSet(null);
  };
  S.cvlD = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.bootsSetup = on() && window.PenumbraViewLink.active() && same(slots(), { title: 'V_STATUS', sub: ['V_ID'], big: 'H_AMT', pill: null, bar: 'H_NUM', fields: T_SETUP.fields });
    R.info.slots = slots(); R.info.layout = C().layout();
    R.chk.layoutIsLinks = sameKeys(C().layout(), T_SETUP) && sameKeys((window.Penumbra.cardsHost.viewLink() || {}).setup, T_SETUP);
    R.chk.prefUntouched = (prefs().lrfix || {}).cards === undefined;
    R.chk.labelsOff = !!q('.pnb-card-fields.is-nolabels', cards()[0]) && qa('.pnb-card-fields dd', cards()[0]).length === 5;
    C().openConfig(); await sleep(200);
    var el = q('#pnbCardsConfig');
    R.chk.windowShowsLink = !!el && q('select[data-slot="bar"]', el).value === 'H_NUM' && q('select[data-slot="title"]', el).value === 'V_STATUS' && qa('#pnbCcfgFields input[type="checkbox"]:checked', el).length === 5 && !q('#pnbCcfgLabels', el).checked;
    C().closeConfig(); await sleep(50);
  };
  // (linkpos) a link from the cards: card 31 scrolled to the top, card 36's details open
  S.cvlE = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var cs = cards(), wr = document.getElementById('results-wrapper');
    R.chk.cardsOn = on() && cs.length === 200 && !!wr;
    cs[30].scrollIntoView({ block: 'start' }); await sleep(300);
    C().openDetails(cs[35]); await sleep(200);
    var b = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(b.token); R.info.token = b.token;
    R.info.d = { tr: d && d.tr, cd: d && d.cd, lc: d && d.lc, st: wr.scrollTop, top: cs[30].getBoundingClientRect().top - wr.getBoundingClientRect().top };
    R.chk.carriesTop = !!d && d.tr === 30;
    R.chk.noLc = !!d && d.lc === undefined;
    R.chk.carriesDetails = !!d && d.cd === undefined && !!d.ck && same(d.ck, window.PenumbraViewLink.record(C().details().tr));   // (cardlink) by its record
    R.chk.included = (b.included || []).indexOf('scroll position') >= 0 && (b.included || []).indexOf('open card') >= 0;
    var desc = window.PenumbraViewLink.describe(b) || []; R.info.desc = desc;
    R.chk.described = desc.some(function (x) { return x === 'card 31 at the top'; }) && desc.some(function (x) { return x === 'the open card (found again by V_ID)'; });   // (cardlink)
    C().closeDetails();
  };
  S.cvlF = async function () {
    await until(function () { return on() && cards().length > 0 && detOpen(); }, 10000); await sleep(300);
    var cs = cards(), wr = document.getElementById('results-wrapper');
    R.chk.bootsCards = on() && cs.length === 200 && window.PenumbraViewLink.active();
    var dt = cs[30].getBoundingClientRect().top - wr.getBoundingClientRect().top; R.info.pos = { dt: dt, st: wr.scrollTop };
    R.chk.topCard = wr.scrollTop > 0 && Math.abs(dt) < 6;
    R.chk.detailsOpen = detOpen() && C().details().at === 35;
    R.chk.detailsRow = detTitle() === text(q('.pnb-card-title', cs[35]));
  };
  // (linkpos) a pivot link: the wrapper scrolled down and across; the page it opens scrolled the same
  function pvEdges() {
    var wr = document.getElementById('results-wrapper'), t = q('#pivotResultTable'), head = q('thead', t), st = q('tbody td[class*="pivot-sticky-col"]', t);
    var left = wr.getBoundingClientRect().left;
    if (st) { var cells = qa('td[class*="pivot-sticky-col"]', st.parentNode); left = Math.max(left, cells[cells.length - 1].getBoundingClientRect().right); }
    return { wr: wr, rows: qa('tbody tr', t), ths: (function () { var hr = qa('thead tr', t); return hr.length ? qa('th', hr[hr.length - 1]) : []; })(), top: wr.getBoundingClientRect().top + head.getBoundingClientRect().height, left: left };
  }
  S.pvlA = async function () {
    await until(function () { return qa('#pivotResultTable tbody tr').length >= 100; }, 15000); await sleep(400);
    var e = pvEdges();
    R.chk.pivotShown = e.rows.length >= 100 && e.ths.length >= 12 && e.wr.clientWidth <= 720;
    e.wr.scrollTop = 900; e.wr.scrollLeft = 300; await sleep(400);
    R.chk.scrolled = e.wr.scrollTop > 0 && e.wr.scrollLeft > 0; R.info.sc = [e.wr.scrollTop, e.wr.scrollLeft, e.wr.scrollWidth, e.wr.clientWidth, e.rows.length, e.ths.length];
    var b = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(b.token); R.info.token = b.token; R.info.d = { pt: d && d.pt, pl: d && d.pl, m: d && d.m };
    R.chk.carriesRow = !!d && d.m === 'pivot' && d.pt > 0 && d.pt < e.rows.length && Math.abs(e.rows[d.pt].getBoundingClientRect().top - e.top) < 40;
    R.chk.carriesCol = !!d && d.pl > 0 && d.pl < e.ths.length;
    R.chk.included = (b.included || []).indexOf('scroll position') >= 0;
    R.chk.described = (window.PenumbraViewLink.describe(b) || []).some(function (x) { return /^pivot row \d+ at the top$/.test(x); });
  };
  S.pvlB = async function () {
    await until(function () { return qa('#pivotResultTable tbody tr').length >= 100; }, 15000);
    var d = window.PenumbraViewLink.decode(new URLSearchParams(location.search).get('view'));
    await until(function () { return document.getElementById('results-wrapper').scrollTop > 0; }, 8000); await sleep(400);
    var e = pvEdges(); R.info.d = { pt: d && d.pt, pl: d && d.pl, st: e.wr.scrollTop, sl: e.wr.scrollLeft };
    R.chk.pivotShown = e.rows.length >= 100 && !!d && d.pt > 0 && d.pl > 0;
    R.chk.rowAtTop = e.wr.scrollTop > 0 && Math.abs(e.rows[d.pt].getBoundingClientRect().top - e.top) < 6;
    R.chk.colAtLeft = e.wr.scrollLeft > 0 && Math.abs(e.ths[d.pl].getBoundingClientRect().left - e.left) < 6;
  };
  // (pvcfg) the report's tiles setup: big = Total N, pill = parent labels, bar = Total Amt, fields = Amt + Mean, no labels
  function leafTile() { return cards().filter(function (c) { return !c.classList.contains('is-total') && (q('.pnb-card-pill', c) || q('.pnb-card-sub', c)); })[0] || null; }
  function meterTitle(c) { var m = c ? q('.pnb-card-meter', c) : null; return m ? m.title : ''; }
  S.pvcfg = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var cs = cards(), leaf = leafTile(); R.info.leaf = leaf ? leaf.outerHTML.replace(/\s+/g, ' ').slice(0, 700) : null;
    var big = leaf ? q('.pnb-card-big small', leaf) : null, pill = leaf ? q('.pnb-card-pill', leaf) : null, meter = leaf ? q('.pnb-card-meter', leaf) : null, dts = leaf ? qa('.pnb-card-pvfields dt', leaf).map(text) : [];
    R.chk.bigPicked = !!big && text(big) === 'Total N';
    R.chk.pillParent = !!pill && pill.title === 'Parent labels' && text(pill).length > 0 && !q('.pnb-card-sub', leaf);
    R.chk.barDrawn = !!meter && parseFloat(meter.firstElementChild.style.width) > 0 && /^Total Amt:/.test(meter.title);
    var ws = cs.filter(function (c) { return !c.classList.contains('is-total') && q('.pnb-card-meter', c); }).map(function (c) { return parseFloat(q('.pnb-card-meter', c).firstElementChild.style.width); });
    R.chk.barRanked = ws.length > 2 && Math.max.apply(null, ws) === 100 && ws.filter(function (w, i, a) { return a.indexOf(w) === i; }).length > 1; R.info.ws = ws.slice(0, 8);
    R.chk.fieldsPicked = dts.length > 0 && dts.every(function (t) { return /Amt|Mean/.test(t); }) && !dts.some(function (t) { return / N$/.test(t); }); R.info.dts = dts.slice(0, 6);
    R.chk.labelsOff = !!leaf && !!q('.pnb-card-pvfields.is-nolabels', leaf);
    var gtc = cs[cs.length - 1];   // (gtlast) the last tile
    R.chk.noBarOnTotal = !!gtc && gtc.classList.contains('is-total') && !q('.pnb-card-meter', gtc) && !q('.pnb-card-pill', gtc);
    // the window over the tiles: the pivot rows shown, the flat rows hidden, the picks as the report's
    R.chk.canConfig = !!C().canConfig && C().canConfig() && (!C().configWhyNot || !C().configWhyNot());
    C().openConfig(); await sleep(250);
    var el = q('#pnbCardsConfig'), pvRows = el ? qa('[data-ccfg="pv"]', el) : [], flRows = el ? qa('[data-ccfg="flat"]', el) : [];
    R.info.rows = [pvRows.length, pvRows.filter(vis).length, flRows.length, flRows.filter(vis).length];
    R.chk.windowPivot = !!el && C().configOpen() && pvRows.length >= 6 && pvRows.every(vis) && flRows.length >= 5 && flRows.every(function (r) { return !vis(r); });
    R.chk.windowShows = !!el && q('#pnbCcfgPvBig', el).value === 'N' && q('#pnbCcfgPvPill', el).value === 'parent' && q('#pnbCcfgPvBar', el).value === 'Amt' && qa('#pnbCcfgPvFields input:checked', el).map(function (b) { return b.value; }).join(',') === 'Amt,Mean' && !q('#pnbCcfgPvLabels', el).checked;
    // a pick: the bar on Mean - the viewer's own tiles, drawn at once, the flat setup not made theirs
    setSel('pnbCcfgPvBar', 'Mean'); await sleep(300);
    var lay1 = C().layout(); R.info.lay1 = lay1;
    R.chk.pickOwn = !!lay1 && !!lay1.pivot && lay1.pivot.bar === 'Mean' && lay1.pivot.big === 'N' && !lay1.own && /^Total Mean:/.test(meterTitle(leafTile()));
    var b = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(b.token); R.info.token = b.token; R.info.cl = d && d.cl;
    R.chk.linkCarries = !!d && d.cv === 1 && !!d.cl && !!d.cl.pivot && d.cl.pivot.bar === 'Mean' && d.cl.pivot.pill === 'parent' && same(d.cl.pivot.fields, ['Amt', 'Mean']);
    // Reset: the viewer's tiles setup goes, the report's draws again
    q('.pnb-ccfg-reset', el).click(); await sleep(300);
    R.chk.resetBack = !C().layout() && /^Total Amt:/.test(meterTitle(leafTile()));
    // an editor: Make default with the bar on Mean - the report's default carries it, the viewer's own goes
    setSel('pnbCcfgPvBar', 'Mean'); await sleep(200);
    var au = C().authored(); R.info.au = au;   // (cfix) no Make default: an editor's Save writes the tiles shown
    if (C().savedToReport) C().savedToReport(au); await sleep(300);
    R.chk.madeDefault = !!au && !!au.pivot && au.pivot.bar === 'Mean' && au.pivot.big === 'N' && !C().layout() && !!C().report().pivot && C().report().pivot.bar === 'Mean' && /^Total Mean:/.test(meterTitle(leafTile()));
    C().closeConfig();
  };
  // (pvlab) one measure with no label: the pill's title and the bar's label say Total Value, as the window's options do
  S.plab = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var leaf = cards().filter(function (c) { return !c.classList.contains('is-total') && q('.pnb-card-pill', c); })[0] || null;
    var pill = leaf ? q('.pnb-card-pill', leaf) : null, meter = leaf ? q('.pnb-card-meter', leaf) : null;
    R.info.words = { pill: pill ? pill.title : null, meter: meter ? meter.title : null, subs: qa('#pivotResultTable th.pivot-sub-header').length };
    R.chk.pillWord = !!pill && pill.title === 'Total Value' && text(pill).length > 0;
    R.chk.meterWord = !!meter && /^Total Value: \S/.test(meter.title) && parseFloat(meter.firstElementChild.style.width) > 0;
    C().openConfig(); await sleep(250);
    var el = q('#pnbCardsConfig'), bar = el ? q('#pnbCcfgPvBar', el) : null, sel = bar ? (bar.tagName === 'SELECT' ? bar : q('select', bar)) : null;
    var opt = sel ? sel.selectedOptions[0] : null; R.info.windowOpt = opt ? { value: opt.value, text: text(opt) } : null;
    R.chk.windowWord = !!opt && opt.value === 'm0' && text(opt) === 'Total Value';
    var done = el ? qa('button', el).filter(function (b) { return text(b) === 'Done'; })[0] : null; if (done) done.click(); await sleep(150);
  };
  // (pvgt, 2026-11-03, ?id=cprojects) the Grand Total tile (the first, is-total) names each value for its own measure. The
  // tfoot's cells carry the drill's data-agg-idx alone (no data-pv-ai): read as 0, every value was named for the first
  // measure, and the setup's picked measures let all or none of them through
  function gtTile() { var cs = cards(), c = cs[cs.length - 1]; return (c && c.classList.contains('is-total')) ? c : null; }   // (gtlast) the last tile
  function tileDts(c) { return c ? qa('.pnb-card-pvfields dt', c).map(text) : []; }
  function leafPv() { return cards().filter(function (c) { return !c.classList.contains('is-total') && qa('.pnb-card-pvfields dt', c).length > 0; })[0] || null; }
  function footRow() { var T = q('#pivotResultTable'); return (T && T.tFoot) ? T.tFoot.rows[0] : null; }
  S.pvgt = async function () {   // no column field (cprojects' shape): Amt the big number, N and Mean the fields
    await until(function () { return on() && cards().length > 1 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var ft = footRow(), fc = ft ? qa('td[data-agg-idx]', ft) : [], gt = gtTile(), dds = gt ? qa('.pnb-card-pvfields dd[data-pvc]', gt) : [];
    R.info.gt = { dts: tileDts(gt), dds: dds.map(text), big: gt ? text(q('.pnb-card-bigval', gt)) : null, leaf: tileDts(leafPv()),
                  foot: fc.map(function (td) { return [td.getAttribute('data-agg-idx'), td.getAttribute('data-pv-ai'), td.getAttribute('data-col-key'), text(td)]; }) };
    R.chk.gtLabels = !!gt && same(tileDts(gt), ['N', 'Mean']);
    R.chk.leafLabels = same(tileDts(leafPv()), ['N', 'Mean']);   // (holds on live: the body's cells carry data-pv-ai)
    R.chk.gtValues = !!gt && fc.length === 3 && text(q('.pnb-card-bigval', gt)) === text(fc[0]) && dds.length === 2
      && dds.every(function (d, i) { return parseInt(d.getAttribute('data-pvc'), 10) === fc[i + 1].cellIndex && text(d) === text(fc[i + 1]); });   // (holds on live: the values were right)
  };
  S.pvgtB = async function () {   // V_STATUS across, the tiles' setup picking N alone; Find on a Mean total the tile leaves out
    await until(function () { return on() && cards().length > 1 && C().state() && C().state().pivot === true && !!FD(); }, 10000); await sleep(200);
    var ft = footRow(), tot = ft ? qa('td[data-col-key][data-agg-idx]', ft).filter(function (td) { return !td.classList.contains('pivot-grand-total'); }) : [];
    var ns = tot.filter(function (td) { return td.getAttribute('data-agg-idx') === '1'; }), want = ns.map(function (td) { return td.getAttribute('data-col-key') + ' N'; });
    var gt = gtTile(), dds = gt ? qa('.pnb-card-pvfields dd[data-pvc]', gt) : [], lf = tileDts(leafPv());
    R.info.gt = { dts: tileDts(gt), want: want, at: dds.map(function (d) { return d.getAttribute('data-pvc'); }), ns: ns.map(function (td) { return td.cellIndex; }), tot: tot.length, leaf: lf };
    R.chk.gtPicked = ns.length >= 2 && tot.length === ns.length * 3 && dds.length === ns.length
      && dds.every(function (d, i) { return parseInt(d.getAttribute('data-pvc'), 10) === ns[i].cellIndex && text(d) === text(ns[i]); });
    R.chk.gtLabelsCol = ns.length >= 2 && same(tileDts(gt), want);
    R.chk.leafPicked = lf.length >= 2 && lf.every(function (t) { return / N$/.test(t); });   // (holds on live: the body's cells carry data-pv-ai)
    // Find on a Mean total that no other cell holds: the tile leaves Mean out, so its line names it (the column, the measure)
    var all = qa('#pivotResultTable td');
    var mc = tot.filter(function (td) { var v = text(td) || ''; return td.getAttribute('data-agg-idx') === '2' && /\d/.test(v) && all.every(function (o) { return o === td || (o.textContent || '').indexOf(v) < 0; }); })[0] || null;
    var v = mc ? text(mc) : null, wl = mc ? mc.getAttribute('data-col-key') + ' Mean' : null;
    if (v) { FD().open(v); await findSettle(); await sleep(300); }
    var ln = gtTile() ? q('.pnb-card-found.is-find', gtTile()) : null;
    R.info.find = { v: v, want: wl, line: ln ? text(ln) : null, lines: foundLines('find').slice(0, 3).map(text) };
    R.chk.gtFound = !!v && !!ln && text(ln).replace(/^Found in: /, '').split(', ').indexOf(wl) >= 0;
    if (v) FD().close();
  };
  // (pvgt2, 2026-11-03) the gaps pvgt left: the big number's label with no row total; Find on a pivot with no column
  // field (a value's key "" read as a label: the hit went to the title, and a hidden one was named '#3'); a Grand Total
  // row's totals with no keys (no breakdown) left off the tile
  function bigWord(c) { return c ? text(q('.pnb-card-big small', c)) : null; }
  S.pvgtD = async function () {   // no column field (cprojects' shape), Find loaded
    await until(function () { return on() && cards().length > 1 && C().state() && C().state().pivot === true && !!FD(); }, 10000); await sleep(200);
    var gt = gtTile(), leaf = leafPv();
    R.info.big = { gt: bigWord(gt), leaf: bigWord(leaf) };
    R.chk.bigLabel = bigWord(gt) === 'Amt' && bigWord(leaf) === 'Amt';   // the big number is the first value (Amt): named for it
    // Find a leaf's Mean value (a term no other cell holds): marked on its tile's value; at Compact (not drawn) named Mean
    var title = leaf ? text(q('.pnb-card-title', leaf)) : null, dts = leaf ? qa('.pnb-card-pvfields dt', leaf) : [], md = null, all = qa('#pivotResultTable td');
    dts.forEach(function (dt) { var dd = dt.nextElementSibling, v = dd ? text(dd) : ''; if (!md && text(dt) === 'Mean' && /\d/.test(v) && all.filter(function (o) { return (o.textContent || '').indexOf(v) >= 0; }).length === 1) md = dd; });
    var v = md ? text(md) : null;
    if (v) { FD().open(v); await findSettle(); await sleep(300); }
    var hs = hl('pnb-find').concat(hl('pnb-find-cur')), tile = function () { return cards().filter(function (c) { return text(q('.pnb-card-title', c)) === title; })[0] || null; };
    R.info.find = { v: v, title: title, n: hs.length, where: hs.slice(0, 3).map(function (r) { return rangeEl(r).className + '|' + rangeText(r); }) };
    R.chk.findValue = !!v && hs.some(function (r) { var e = rangeEl(r); return !!e.closest('.pnb-card-pv [data-pvc]') && e.closest('.pnb-card') === tile(); });
    C().setSize('compact'); await until(function () { return host().classList.contains('is-compact'); }, 4000); await sleep(400);
    if (v) { await findType(v); await sleep(300); }
    var ln = tile() ? q('.pnb-card-found.is-find', tile()) : null;
    R.info.compact = { line: ln ? text(ln) : null, lines: foundLines('find').slice(0, 3).map(text) };
    R.chk.findNamed = !!ln && text(ln).replace(/^Found in: /, '').split(', ').indexOf('Mean') >= 0 && !/#\d|@label/.test(text(ln));
    if (v) FD().close(); C().setSize('standard'); await sleep(300);
  };
  S.pvgtC = async function () {   // no breakdown (V_STATUS across): the Grand Total row's totals carry no keys at all
    await until(function () { return on() && cards().length > 1 && C().state() && C().state().pivot === true && !!FD(); }, 10000); await sleep(200);
    var MS = ['Amt', 'N', 'Mean'], ft = footRow(), lr = q('#pivotResultTable tbody tr[data-pivot-row]');
    var tot = ft ? qa('td', ft).filter(function (td) { return !td.hasAttribute('colspan') && !td.classList.contains('pivot-grand-total'); }) : [];
    var vals = lr ? qa('td[data-pv-ai]', lr) : [], want = vals.map(function (td) { return td.getAttribute('data-pv-ck') + ' ' + MS[+td.getAttribute('data-pv-ai')]; });
    var keyless = tot.length > 0 && tot.every(function (td) { return !td.hasAttribute('data-col-key') && !td.hasAttribute('data-agg-idx') && !td.hasAttribute('data-pv-ai'); });
    var gt = gtTile(), bv = gt ? q('.pnb-card-bigval[data-pvc]', gt) : null, bi = bv ? tot.map(function (td) { return td.cellIndex; }).indexOf(+bv.getAttribute('data-pvc')) : -1;
    var dds = gt ? qa('.pnb-card-pvfields dd[data-pvc]', gt) : [], got = dds.map(function (d) { return [text(d.previousElementSibling), +d.getAttribute('data-pvc'), text(d)]; });
    var exp = tot.map(function (td, k) { return [want[k], td.cellIndex, text(td)]; }).filter(function (x, k) { return k !== bi; });
    R.info.gt = { keyless: keyless, tot: tot.length, want: want, got: got.slice(0, 9), big: bv ? [bigWord(gt), text(bv), bi] : null, leaf: tileDts(leafPv()) };
    R.chk.gtKeyless = keyless && tot.length === 9 && want.length === 9 && same(got, exp);
    // (cardsweep 5, 2026-11-19) no breakdown: the big number is the row total (the footer's own total cell, found by its
    // class and place - it carries no keys), not the first column's value
    var gtc = ft ? qa('td.pivot-grand-total', ft).filter(function (td) { return !td.hasAttribute('data-row-field') && !td.hasAttribute('colspan'); }) : [];
    R.info.gt.rowTotal = gtc.length ? [gtc[0].cellIndex, text(gtc[0])] : null;
    R.chk.bigKeyless = keyless && !!bv && gtc.length > 0 && +bv.getAttribute('data-pvc') === gtc[0].cellIndex && text(bv) === text(gtc[0]) && /^Total/.test(bigWord(gt));
    var lf = tileDts(leafPv());
    R.chk.bodyKeyless = lf.length >= 6 && lf.every(function (t) { return /^(Closed|Open|Pending) (Amt|N|Mean)$/.test(t); });   // (holds on live: the body's cells carry data-pv-ck + data-pv-ai)
    // Find on a keyless total no other cell holds: marked on the Grand Total tile's value (the hit went to its title)
    var all = qa('#pivotResultTable td'), mc = tot.filter(function (td, k) { var v = text(td) || ''; return k !== bi && /\d/.test(v) && all.every(function (o) { return o === td || (o.textContent || '').indexOf(v) < 0; }); })[0] || null;
    var v = mc ? text(mc) : null;
    if (v) { FD().open(v); await findSettle(); await sleep(300); }
    var hs = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.info.find = { v: v, at: mc ? mc.cellIndex : null, n: hs.length, where: hs.slice(0, 3).map(function (r) { return rangeEl(r).className + '|' + (rangeEl(r).getAttribute('data-pvc') || '') + '|' + rangeText(r); }) };
    R.chk.findKeyless = !!v && hs.some(function (r) { var e = rangeEl(r), d = e.closest('.pnb-card-pv [data-pvc]'); return !!d && d.closest('.pnb-card') === gtTile() && +d.getAttribute('data-pvc') === mc.cellIndex; });
    if (v) FD().close();
  };
  S.pvcfgB = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 10000); await sleep(400);
    var lay = C().layout(); R.info.lay = lay; R.info.leaf = leafTile() ? leafTile().outerHTML.replace(/\s+/g, ' ').slice(0, 400) : null;
    R.chk.linkApplied = !!lay && !!lay.pivot && lay.pivot.bar === 'Mean' && lay.pivot.pill === 'parent' && /^Total Mean:/.test(meterTitle(leafTile())) && !!q('.pnb-card-pill', leafTile());
    R.chk.prefUntouched = (prefs().lrfix || {}).cards === undefined;
  };
  S.cvlA = async function () {
    await pickView('cards');
    var b = window.PenumbraViewLink.build(); R.info.token = b.token; R.info.build = { len: b.url && b.url.length, included: b.included, dropped: b.dropped, cv: b.view && b.view.cv };
    var d = window.PenumbraViewLink.decode(b.token);
    R.chk.carriesCv = !!d && d.cv === 1 && b.view.cv === 1;
    R.chk.included = (b.included || []).indexOf('card view') >= 0;
    var desc = window.PenumbraViewLink.describe(b);
    R.chk.described = (desc || []).some(function (x) { return /shown as cards/.test(x); });
    await pickView('table');
    var b2 = window.PenumbraViewLink.build();
    R.chk.noCvOnTable = !!b2.view && b2.view.cv === undefined && (b2.included || []).indexOf('card view') < 0;
  };
  S.cvlB = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.bootsCards = on() && cards().length === 200 && C().view() === 'cards' && window.PenumbraViewLink.active();
    R.chk.prefUntouched = (prefs().lrfix || {}).view === undefined;
  };
  S.cvlT = async function () {
    await sleep(1500);
    R.chk.linkWins = !!window.PenumbraViewLink.active() && !on() && C().view() === 'table' && vis(sw());
    R.info.vl = [!!window.PenumbraViewLink.active(), on(), C().view()];
  };
  S.ca11y = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var themes = (window.__THEMES || []).filter(function (t) { return !t.legacy; });
    R.chk.themes = themes.length >= 18;
    var fails = [], pillFails = [], swFails = [], measured = [];
    for (var i = 0; i < themes.length; i++) {
      applyTheme(themes[i]); await sleep(60);
      var c = cards()[0], title = q('.pnb-card-title', c), dt = q('.pnb-card-fields dt', c), sub = q('.pnb-card-sub', c), big = q('.pnb-card-big small', c), pill = q('.pnb-card-pill', c), grp = null;
      var bg = bgOf(c);
      var rT = ratio(fgOf(title), bg), rD = ratio(fgOf(dt), bg), rS = ratio(fgOf(sub), bg), rB = ratio(fgOf(big), bg);
      measured.push([themes[i].id, +rT.toFixed(2), +rD.toFixed(2), +rS.toFixed(2)]);
      if (rT < 4.5) fails.push([themes[i].id, 'title', +rT.toFixed(2)]);
      if (rD < 4.5) fails.push([themes[i].id, 'label', +rD.toFixed(2)]);
      if (rS < 4.5) fails.push([themes[i].id, 'sub', +rS.toFixed(2)]);
      if (rB < 4.5) fails.push([themes[i].id, 'bigunit', +rB.toFixed(2)]);
      var rP = ratio(fgOf(pill), bgOf(pill)); if (rP < 4.5) pillFails.push([themes[i].id, +rP.toFixed(2)]);
      var selO = q('#pnbCardsSwitch .pnb-cseg-opt.is-selected'), unsel = q('#pnbCardsSwitch .pnb-cseg-opt:not(.is-selected)'), thumb = q('#pnbCardsSwitch .pnb-cseg-thumb'), track = q('#pnbCardsSwitch .pnb-cseg-track');
      var thumbBg = blend(rgba(getComputedStyle(thumb).backgroundColor) || [0, 0, 0, 0], bgOf(track)), trackBg = bgOf(track);
      var rSel = ratio(blend(rgba(getComputedStyle(selO).color), thumbBg), thumbBg), rUn = ratio(blend(rgba(getComputedStyle(unsel).color), trackBg), trackBg);
      // (2026-11-29) Neon Pulse: white on its brand fill by the user's choice (15ff825 neonwear; the DELIBERATE CONTRAST
      // EXCEPTION comment in themes_config.php). Exempt for exactly this pair - the selected option in the theme's own
      // --on-brand on a thumb of its own --brand-primary; any other ink or fill is still held to 4.5:1.
      var swExempt = false;
      if (rSel < 4.5 && themes[i].id === 'theme-neon-pulse') {
        var pp = document.createElement('span'); pp.style.color = 'var(--on-brand)'; pp.style.backgroundColor = 'var(--brand-primary)'; document.body.appendChild(pp);
        var ppc = getComputedStyle(pp); swExempt = ppc.color === getComputedStyle(selO).color && ppc.backgroundColor === getComputedStyle(thumb).backgroundColor; pp.remove();
        if (swExempt) measured.push([themes[i].id, 'switch selected exempt (on-brand on brand)', +rSel.toFixed(2)]);
      }
      if (rSel < 4.5 && !swExempt) swFails.push([themes[i].id, 'selected', +rSel.toFixed(2)]);
      if (rUn < 4.5) swFails.push([themes[i].id, 'unselected', +rUn.toFixed(2)]);
    }
    applyTheme({ id: 'theme-default', isDark: false, modern: false });
    R.chk.contrast = fails.length === 0; R.chk.pillContrast = pillFails.length === 0; R.chk.switchContrast = swFails.length === 0;
    R.info.contrast = { fails: fails, pill: pillFails, sw: swFails, measured: measured };
  };
  S.cphone = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var grid = q('#pnbCardsHost .pnb-cards-grid'), cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
    // (the harness's own fixed-width chrome holds the layout viewport near 465px; a real phone page reads 375)
    R.chk.oneColumn = cols === 1 && window.innerWidth < 600;
    R.chk.noHScroll = document.documentElement.scrollWidth <= window.innerWidth + 1 && host().scrollWidth <= host().clientWidth + 1 && cards()[0].getBoundingClientRect().right <= window.innerWidth;
    R.chk.count = cards().length === shownRows().length && cards().length === 200;
    R.info.phone = [window.innerWidth, cols, document.documentElement.scrollWidth, host().scrollWidth, host().clientWidth];
  };
  S.cperf = async function () {
    var t0 = performance.now(); C().set('cards'); var wall = performance.now() - t0;
    await sleep(100);
    var st = C().state(); R.info.perf = { draw: st && st.ms, wall: wall, rows: st && st.rows, cards: cards().length };
    R.chk.thousand = !!st && st.rows === 1000 && cards().length === 1000 && shownRows().length === 1000;
    R.chk.noMore = !!st && st.more === 0 && !q('.pnb-cards-morebtn');
    // (2026-12-06) was "under 300 ms" (under300), which measured the machine: since the cards are packed (cfix, cc6fc06) a draw waits for the page's own
    // layout of the 1,000 cards, 200 to 500 ms on one build and one computer. Now against the same page, in turns, the best of six each (a busy moment hits
    // both): a draw costs less than two plain layouts of the same cards (it is 0.6 to 0.9 of one), and with nothing to lay out (the host's parent hidden) its
    // script costs less than five times what the browser needs to read the same HTML (it is 2.1 to 2.8 times). And one more layout, which a time cannot tell for
    // sure: a draw reads each card's size once
    var par = host().parentNode, T = { draw: [], layout: [], script: [], parse: [] }, best = {}, full = true;
    function drawOnce() { C().redraw(); var s = C().state(); full = full && !!s && s.rows === 1000 && cards().length === 1000; return s ? s.ms : 1e9; }
    for (var k = 0; k < 6; k++) {
      T.draw.push(drawOnce()); await sleep(100);
      var g = q('.pnb-cards-grid', host()), htm = g.outerHTML, d = document.createElement('div'), s0;
      g.style.display = 'none'; void host().offsetHeight;
      s0 = performance.now(); g.style.display = ''; void cards()[0].getBoundingClientRect().height; T.layout.push(performance.now() - s0);
      s0 = performance.now(); d.innerHTML = htm; T.parse.push(performance.now() - s0); await sleep(100);
      var was = par.style.display; par.style.display = 'none'; void document.body.offsetHeight; T.script.push(drawOnce()); par.style.display = was; await sleep(100);
    }
    Object.keys(T).forEach(function (n) { best[n] = +Math.min.apply(null, T[n]).toFixed(1); }); R.info.best = best;
    var EP = Element.prototype, gbr = EP.getBoundingClientRect, reads = 0, mixed = 0, last = null, lastSpan = '';
    // (2026-12-25, faultfix) mixed: a card's span written while the heights are still read, so the next read lays the page out again. Counted, as the times
    // above cannot tell (a draw with ten of them took 1.5 to 2.2 plain layouts on a busy PC, one without 0.8 to 1.8)
    EP.getBoundingClientRect = function () {
      if (this.classList.contains('pnb-card')) { reads++; if (last && last.style.gridRowEnd !== lastSpan) mixed++; last = this; lastSpan = this.style.gridRowEnd; }
      return gbr.apply(this, arguments);
    };
    try { drawOnce(); } finally { EP.getBoundingClientRect = gbr; }
    best.reads = reads; best.mixed = mixed;
    R.chk.drawCheap = full && best.draw < 3 * best.layout && best.script < 5 * best.parse && reads >= 1000 && reads < 1500 && mixed === 0;   // (2026-12-25, faultfix) was 2 *: a busy PC measured 1.98 on the app as it is, and the two counts see a second layout for sure
  };
  S.cmore = async function () {
    await pickView('cards');
    R.chk.capped = cards().length === 1000 && shownRows().length === 2500;
    var btn = q('.pnb-cards-morebtn');
    R.chk.moreButton = !!btn && text(btn) === 'Show 1,000 more';
    R.chk.moreText = text(q('.pnb-cards-moretxt')) === '1,000 of 2,500 cards drawn';
    if (btn) btn.click(); await until(function () { return cards().length === 2000; }, 8000);
    R.chk.moreDraws = cards().length === 2000 && text(q('.pnb-cards-moretxt')) === '2,000 of 2,500 cards drawn';
    // (cardsweep 8, 2026-11-19) 2,500 rows kept: no second draw 160 ms after every draw any more - main.js's deferred
    // format / rewrite passes call cards.formatted() themselves; a Show more is not a data change, so one draw
    await sleep(700);
    R.chk.deferredDraw = !!C().state() && !C().state().again && cards().length === 2000;
  };

  // (cxl) the Extra large size: the author's default, the size list, one or two cards per row at 1500px, every field,
  // the link's cz, the viewer's pref, the form's option, back to Large
  S.cxl = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var st = C().state();
    R.chk.authorXl = !!st && st.size === 'xl' && host().classList.contains('is-xl') && !host().classList.contains('is-large') && C().size() === 'xl';
    R.chk.sizeOptions = qa('option', sizeSel()).map(function (o) { return o.value; }).join(',') === 'compact,standard,large,xl' && sizeSel().value === 'xl';
    var cs = cards(), per = 1; while (per < cs.length && cs[per].offsetTop === cs[0].offsetTop) per++;
    R.info.xl = { per: per, w: cs[0].getBoundingClientRect().width, host: host().getBoundingClientRect().width };
    R.chk.twoPerRow = host().classList.contains('is-xl') && per >= 1 && per <= 2 && cs[0].getBoundingClientRect().width >= 500;
    R.chk.allFields = host().classList.contains('is-xl') && parts().fields === 200 && qa('#pnbCardsHost .pnb-card-fields dd').length === 600 && parts().bigs === 200;
    C().setSize('xl'); await sleep(100);
    var b = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(b.token);
    R.chk.linkCz = !!d && d.cv === 1 && d.cz === 'xl' && (window.PenumbraViewLink.describe(b) || []).some(function (x) { return /shown as extra large cards/.test(x); });
    R.chk.prefXl = (prefs().lrfix || {}).size === 'xl';
    pickSize('large'); await until(function () { return C().state() && C().state().size === 'large'; }, 4000);
    R.chk.backToLarge = host().classList.contains('is-large') && !host().classList.contains('is-xl') && (prefs().lrfix || {}).size === 'large';
    // (round N) an editor's default at Extra large, then Large, through Configure cards
    C().openConfig(); await until(cfgShown, 3000);
    setSel('pnbCcfgSize', 'xl'); await sleep(150); var b2 = bsoCards();   // (cfix) the editor's Save writes the size shown
    setSel('pnbCcfgSize', 'large'); await sleep(150); var b3 = bsoCards();
    R.chk.formXl = !!b2 && b2.size === 'xl' && !!b3 && b3.size === 'large';
    C().closeConfig();
    if (P.get('shot')) { pickSize('xl'); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); } await sleep(300); }
  };
  S.cxlvl = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.bootsXl = on() && C().size() === 'xl' && host().classList.contains('is-xl') && window.PenumbraViewLink.active();
    R.chk.prefUntouched = (prefs().lrfix || {}).size === undefined;
  };
  // (cmenu) the right-click menus: the engine's own menu (#pnbHeadMenu) for the element behind a card part
  function menu() { return q('#pnbHeadMenu'); }
  function acts(root) { return qa('.pnb-hm-item', root || menu()).map(function (i) { return i.getAttribute('data-act'); }); }
  function rclick(el, o) {
    o = o || {}; var r = el.getBoundingClientRect();
    var ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: o.x === undefined ? r.left + 5 : o.x, clientY: o.y === undefined ? r.top + 5 : o.y, shiftKey: !!o.shift, view: window });
    el.dispatchEvent(ev); return ev;
  }
  function keyOn(el, k, shift) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: !!shift, bubbles: true, cancelable: true })); }
  async function openSub(act) { var it = menu() ? q('.pnb-hm-item[data-act="' + act + '"]', menu()) : null; if (!it) return null; it.click(); await until(function () { return !!q('.pnb-hm-sub'); }, 2000); return q('.pnb-hm-sub'); }
  S.cmenu = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var cs = cards(), c0 = cs[0], tr0 = shownRows()[0];
    // a value (the pill = V_STATUS): its column's menu, the value first, marked on the cell behind it; the card's items after the column's
    var pill = q('.pnb-card-pill[data-col="V_STATUS"]', c0), ev = rclick(pill);
    await sleep(80);
    var m = menu(), a = acts();
    R.info.valueActs = a;
    R.chk.valueMenu = ev.defaultPrevented && !!m && text(q('.pnb-hm-name', m)) === thName('V_STATUS') && (a.indexOf('filterMenu') >= 0 || a.indexOf('cellFilter') >= 0) && td(tr0, 'V_STATUS').classList.contains('pnb-hm-cell');
    R.chk.extras = a.indexOf('cardSize') >= 0 && a.indexOf('cardsTable') >= 0 && a.indexOf('sortAsc') >= 0 && a.indexOf('cardSize') > a.indexOf('sortAsc');
    // Filter to the value: the engine's item runs on the cell's value - the table filters, the cards follow
    var v = tdText(tr0, 'V_STATUS'), fi = m ? q('.pnb-hm-item[data-act="cellFilter"]', m) : null;
    if (!fi) { var fsub = await openSub('filterMenu'); fi = fsub ? q('.pnb-hm-item[data-act="cellFilter"]', fsub) : null; }
    if (fi) fi.click();
    await until(function () { return !menu() && shownRows().length > 0 && shownRows().length < 200 && shownRows().every(function (r) { return tdText(r, 'V_STATUS') === v; }) && same(cardRows(), shownRows().map(rowIdx)); }, 6000);
    R.chk.filterRuns = !!fi && shownRows().length > 0 && shownRows().length < 200 && shownRows().every(function (r) { return tdText(r, 'V_STATUS') === v; }) && same(cardRows(), shownRows().map(rowIdx));
    R.info.filtered = [v, shownRows().length, cards().length, q('#tableSearch') && q('#tableSearch').value];
    await runSearch(''); await until(function () { return shownRows().length === 200 && cards().length === 200; }, 6000);
    cs = cards(); c0 = cs[0];
    // the card's empty area (a field's label): the row's items alone (Copy this row, notes), none of the column's tools, the card's title on top
    ev = rclickWhite(c0); await sleep(80);   // (cfix) the padding: a field's label opens its heading's menu now
    m = menu(); a = acts(); R.info.cardActs = a;
    R.chk.cardRowOnly = ev.defaultPrevented && !!m && a.indexOf('sortAsc') < 0 && a.indexOf('filterMenu') < 0 && a.indexOf('cellFilter') < 0 && a.indexOf('hide') < 0
      && (a.indexOf('copyRow') >= 0 || a.indexOf('copyMenu') >= 0) && a.indexOf('cardsTable') >= 0 && text(q('.pnb-hm-name', m)) === text(q('.pnb-card-title', c0));
    // Card size: the four sizes, the one shown ticked; a pick redraws
    var sub = await openSub('cardSize'), sa = sub ? acts(sub) : [];
    R.info.sizeActs = sa;
    R.chk.sizeList = same(sa, ['cardSize-compact', 'cardSize-standard', 'cardSize-large', 'cardSize-xl']) && !!sub && q('.pnb-hm-item[data-act="cardSize-standard"]', sub).getAttribute('aria-checked') === 'true';
    if (sub) q('.pnb-hm-item[data-act="cardSize-compact"]', sub).click();
    await until(function () { return !menu() && host().classList.contains('is-compact'); }, 4000);
    R.chk.sizePick = host().classList.contains('is-compact') && C().size() === 'compact' && !menu();
    C().setSize('standard'); await until(function () { return !host().classList.contains('is-compact') && cards().length === 200; }, 4000);
    // a link in a card, Shift+right-click: the browser's own menu (none of ours, nothing prevented)
    var lnk = q('.pnb-card-val[data-col="V_LINK"] a', cards()[0]); ev = rclick(lnk); await sleep(50);
    R.chk.linkKeepsBrowser = !!lnk && !ev.defaultPrevented && !menu();
    ev = rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[0]), { shift: true }); await sleep(50);
    R.chk.shiftKeepsBrowser = !ev.defaultPrevented && !menu();
    // the keyboard: Shift+F10 on a focused card opens its menu under it, the first item focused; Esc closes it and the focus comes back
    var card = cards()[1]; card.focus(); keyOn(card, 'F10', true); await sleep(80);
    m = menu(); var mr = m ? m.getBoundingClientRect() : null, cr = card.getBoundingClientRect();
    R.info.kbd = { m: !!m, active: document.activeElement && document.activeElement.className, mr: mr && [mr.left, mr.top], cr: [cr.left, cr.top, cr.bottom] };
    R.chk.keyboardOpens = !!m && m.contains(document.activeElement) && document.activeElement.classList.contains('pnb-hm-item') && mr.top >= cr.top - 2 && mr.left < cr.right;
    var kOpened = R.chk.keyboardOpens;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    R.chk.escRefocus = kOpened && !menu() && document.activeElement === card;   // (a menu that never opened proves nothing)
    // the Menu key too; Show as table from the menu
    keyOn(card, 'ContextMenu'); await sleep(80);
    var stb = menu() ? q('.pnb-hm-item[data-act="cardsTable"]', menu()) : null;
    R.chk.menuKeyOpens = !!menu() && !!stb;
    if (stb) stb.click(); await until(function () { return !on(); }, 4000);
    R.chk.showTable = !on() && !menu() && opt('table').getAttribute('aria-checked') === 'true' && host().hidden;
    if (P.get('shot')) { await pickView('cards'); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); } rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[2])); await sleep(250); }
  };
  // (cmsize) the menus at every size, the size picked through the viewer's own list: a value, the card's empty area
  // (its head, beside the title) and, grouped (gmsize), a band
  async function menusAtSizes(grouped) {
    var sizes = ['compact', 'standard', 'large', 'xl'], out = {};
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i];
      pickSize(s); await until(function () { return C().state() && C().state().size === s && cards().length > 0; }, 5000);
      var c0 = cards()[0], val = q('[data-col]', c0), head = q('.pnb-card-head', c0), r = { size: C().size(), cls: host().className };
      var ev = rclick(val); await sleep(80);
      r.value = !!menu() && ev.defaultPrevented && acts().indexOf('cardsTable') >= 0 && !!q('td.pnb-hm-cell');
      r.valueActs = acts().length;
      ev = rclick(head, { x: head.getBoundingClientRect().right - 2, y: head.getBoundingClientRect().top + 2 }); await sleep(80);
      r.area = !!menu() && ev.defaultPrevented && acts().indexOf('cardsTable') >= 0 && acts().indexOf('sortAsc') < 0;
      if (grouped) { ev = rclick(tog(0)); await sleep(80); r.band = !!menu() && ev.defaultPrevented && acts().indexOf('gToggle') >= 0; }
      if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(40);
      out[s] = r;
    }
    return out;
  }
  S.cmsize = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var r = await menusAtSizes(false); R.info.sizes = r;
    ['compact', 'standard', 'large', 'xl'].forEach(function (s) { R.chk['value_' + s] = !!r[s] && r[s].value; R.chk['area_' + s] = !!r[s] && r[s].area; });
    // (menusel; the user's live tab, 10-28) a selection of nothing but whitespace left inside a card (the end of the title to
    // the start of the big number: what a Shift+click or a slip of the mouse leaves) must not hand the card's right-click to
    // the browser; a selection of real text in the card still does (Copy), as a selected table cell does
    var c0 = cards()[0], tt = q('.pnb-card-title', c0), head = q('.pnb-card-head', c0), tn = tt.firstChild;
    var rg = document.createRange(); rg.setStart(tn, tn.textContent.length); rg.setEnd(head, head.childNodes.length);   // (past the title, before the pill: no text)
    var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
    R.info.sel = { collapsed: sl.isCollapsed, text: JSON.stringify(String(sl)), contains: sl.containsNode(tt, true) };
    var ev = rclick(tt); await sleep(80);
    R.chk.blankSelectionIgnored = !sl.isCollapsed && String(sl).trim() === '' && ev.defaultPrevented && !!menu() && acts().indexOf('cardsTable') >= 0;
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(40);
    rg = document.createRange(); rg.selectNodeContents(tn); sl.removeAllRanges(); sl.addRange(rg);
    ev = rclick(tt); await sleep(80);
    R.chk.textSelectionKeepsBrowser = String(sl).trim().length > 0 && !ev.defaultPrevented && !menu();
    sl.removeAllRanges();
  };
  S.gmsize = async function () {
    await until(function () { return on() && grps().length > 0 && cards().length > 0; }, 10000);
    var r = await menusAtSizes(true); R.info.sizes = r;
    ['compact', 'standard', 'large', 'xl'].forEach(function (s) { R.chk['value_' + s] = !!r[s] && r[s].value; R.chk['band_' + s] = !!r[s] && r[s].band; });
  };
  // (cdet) the card details window
  function det() { return q('#pnbCardDetails'); }
  function detOpen() { return !!det() && vis(det()) && C().details().open; }
  function detTitle() { return text(q('#pnbCdetTitle')); }
  function detPos() { return text(q('#pnbCardDetails .pnb-cdet-pos')); }
  function detPairs() { return qa('#pnbCardDetails .pnb-cdet-fields dt').map(function (d) { return [text(d), text(d.nextElementSibling)]; }); }
  function shownCols() { return qa('#tableHeader th[data-colname]').filter(function (t) { return t.style.display !== 'none' && t.getAttribute('data-colname') !== '#' && t.getAttribute('data-colname').indexOf('__JOURNAL') !== 0; }).map(function (t) { return t.getAttribute('data-colname'); }); }
  S.cdet = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var cs = cards(), c2 = cs[2], tr2 = shownRows()[2];
    q('.pnb-card-fields dt', c2).click(); await sleep(150);
    R.chk.clickOpens = detOpen() && det().getAttribute('role') === 'dialog' && detTitle() === tdText(tr2, 'V_NAME') && !!document.activeElement.closest('#pnbCardDetails') && c2.getAttribute('aria-current') === 'true';
    var hb = q('#pnbCardDetails .pnb-cdet-card');
    R.chk.header = !!hb && text(q('.pnb-card-bigval', hb)) === tdText(tr2, 'H_AMT') && !!q('.pnb-card-pill', hb) && text(q('.pnb-card-pill', hb)) === tdText(tr2, 'V_STATUS') && !!q('.pnb-card-meter', hb);
    var pairs = detPairs(), cols = qa('#tableHeader th[data-colname]').filter(function (t) { var n = t.getAttribute('data-colname'); return (t.style.display !== 'none' || n === 'H_TEXT') && n !== '#' && n.indexOf('__JOURNAL') !== 0; }).map(function (t) { return t.getAttribute('data-colname'); });   // (cfix) the card's hidden field too
    R.info.det = { pairs: pairs.slice(0, 8), cols: cols, pos: detPos() };
    R.chk.shownColumns = pairs.length > 0 && same(pairs.map(function (p) { return p[0]; }), cols.map(thName));
    R.chk.values = pairs.length === cols.length && pairs.every(function (p, i) { return p[1] === tdText(tr2, cols[i]); });
    // the card shows H_AMT / H_NUM / H_TEXT (hidden columns): (cfix, the user) the list has H_TEXT, the card's FIELD, and no other
    R.chk.noHidden = pairs.length > 0 && pairs.filter(function (p) { return /^H_/.test(p[0]); }).map(function (p) { return p[0]; }).join() === thName('H_TEXT') && qa('#tableHeader th[data-colname^="H_"]').some(function (t) { return t.style.display === 'none'; }) && !!q('.pnb-card-fields dd[data-col="H_TEXT"]', c2);
    R.chk.position = detPos() === expPos(2, flatKept().length, rppNow()) && !q('#pnbCardDetails .pnb-cdet-prev').disabled && !q('#pnbCardDetails .pnb-cdet-next').disabled;
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(120);
    var tr3 = shownRows()[3];
    R.chk.next = detTitle() === tdText(tr3, 'V_NAME') && detPos() === expPos(3, flatKept().length, rppNow()) && cs[3].getAttribute('aria-current') === 'true' && C().details().at === 3;
    keyOn(document.activeElement, 'ArrowLeft'); await sleep(120);
    R.chk.prevKey = detTitle() === tdText(tr2, 'V_NAME') && C().details().at === 2;
    keyOn(document.activeElement, 'Escape'); await sleep(120);
    R.chk.escCloses = !detOpen() && document.activeElement === cards()[2];
    // the filter respected: only the rows shown are stepped through
    await runSearch('V_STATUS = Closed'); await until(function () { return shownRows().length > 0 && shownRows().length < 200 && same(cardRows(), shownRows().map(rowIdx)); }, 6000);
    var sr = shownRows();
    q('.pnb-card-fields dt', cards()[0]).click(); await sleep(150);
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(120);
    R.chk.filtered = detOpen() && detTitle() === tdText(sr[1], 'V_NAME') && detPos() === expPos(1, flatKept().length, rppNow()) && detPairs().some(function (p) { return p[0] === thName('V_STATUS') && p[1] === 'Closed'; });
    R.info.filtered = [sr.length, detTitle(), tdText(sr[1], 'V_NAME'), detPos()];
    // a right-click on a value inside: that cell's menu (the engine's), the menu's Escape closes the menu alone
    var dd = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]'), ev = rclick(dd); await sleep(100);
    R.chk.menuInside = ev.defaultPrevented && !!menu() && text(q('.pnb-hm-name', menu())) === thName('V_DATE') && td(sr[1], 'V_DATE').classList.contains('pnb-hm-cell') && acts().indexOf('cardOpen') < 0 && acts().indexOf('cardsTable') < 0 && acts().indexOf('cardConfig') >= 0;
    var dt0 = dd ? dd.previousElementSibling : null, bg0 = dt0 ? getComputedStyle(dt0).backgroundColor : '';
    R.chk.menuMark = !!dd && dd.classList.contains('is-menu-for') && !!menu() && bg0 !== 'rgba(0, 0, 0, 0)' && bg0 !== 'transparent';
    var aeD = function (n) { return n ? (n.tagName + '#' + (n.id || '') + '.' + String(n.className || '').slice(0, 60)) : null; }, ae0 = document.activeElement;
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(100);
    R.info.menuEsc = { before: aeD(ae0), after: aeD(document.activeElement), inMenu: !!(ae0 && ae0.closest && ae0.closest('.pnb-hm')), backInDet: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#pnbCardDetails')) };
    R.chk.menuMarkGoes = R.chk.menuMark === true && !!dd && !dd.classList.contains('is-menu-for') && !menu();   // (after the mark: never vacuous)
    R.info.mark = { bg: bg0, cls: dd ? dd.className : null };
    // (2026-11-19, mut4) ...and the focus is back inside the window (the engine's own close puts it there). The csw2 line
    // and escMine (ab526da, 2026-11-02) keep the window open even without the menu guard in onHostKey, but then the
    // cards' listener closes the menu itself and the focus falls to the body under the dialog: that is what m-escmenu breaks now
    R.chk.menuEscKeepsOpen = !menu() && detOpen() && R.info.menuEsc.inMenu === true && R.info.menuEsc.backInDet === true;
    C().closeDetails(); await sleep(80);
    // Open details from a card's own menu
    ev = rclick(q('.pnb-card-fields dt', cards()[1])); await sleep(100);
    var op = menu() ? q('.pnb-hm-item[data-act="cardOpen"]', menu()) : null; if (op) op.click(); await sleep(200);
    R.chk.openFromMenu = !!op && detOpen() && detTitle() === tdText(sr[1], 'V_NAME');
    C().closeDetails(); await sleep(80);
    // the API (the palette's row): the selected card, else the focused one
    cards()[2].focus(); keyOn(cards()[2], ' '); await sleep(60);
    C().openDetails(); await sleep(150);
    R.chk.apiOpen = detOpen() && C().details().at === 2 && C().selected() === parseInt(cards()[2].getAttribute('data-row'), 10);
    C().closeDetails(); await sleep(60);
    await runSearch(''); await until(function () { return shownRows().length === 200; }, 6000);
    if (P.get('shot')) { if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); } q('.pnb-card-fields dt', cards()[2]).click(); await sleep(300); }
  };
  S.gdet = async function () {
    await until(function () { return on() && grps().length > 1 && cards().length > 0; }, 10000);
    var g0 = grps()[0], inG0 = qa('.pnb-card', g0), last = inG0[inG0.length - 1], all = cards(), li = all.indexOf(last);
    q('.pnb-card-title', last).click(); await sleep(150);
    R.chk.opensInGroup = detOpen() && C().details().at === li && detPos() === (li + 1) + ' of ' + all.length + ' cards' && li > 0;
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(120);
    var firstG1 = q('.pnb-card', grps()[1]);
    R.chk.nextCrossesBand = C().details().at === li + 1 && all[li + 1] === firstG1 && firstG1.getAttribute('aria-current') === 'true' && detTitle() === text(q('.pnb-card-title', firstG1));
    R.chk.countAll = C().details().count === all.length && all.length === 300;
    C().closeDetails();
  };
  S.pdet = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 8000);
    var cs = cards(), leaf = cs.filter(function (c) { return !c.classList.contains('is-total'); })[0], li = cs.indexOf(leaf);
    q('.pnb-card-title', leaf).click(); await sleep(150);
    R.chk.tileOpens = detOpen() && detTitle() === text(q('.pnb-card-title', leaf)) && text(q('#pnbCdetSub')) === 'Pivot tile';
    var dts = qa('#pnbCardDetails .pnb-card-pvfields dt').map(text), tdts = qa('.pnb-card-pvfields dt', leaf).map(text);
    R.chk.tileFields = dts.length > 0 && same(dts, tdts) && text(q('#pnbCardDetails .pnb-card-bigval')) === text(q('.pnb-card-bigval', leaf));
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(120);
    R.chk.nextTile = C().details().at === li + 1 && detTitle() === text(q('.pnb-card-title', cs[li + 1]));
    q('#pnbCardDetails .pnb-cdet-prev').click(); await sleep(120);
    var btn = q('#pnbCardDetails .pnb-cdet-drill'); if (btn) btn.click();
    var opened = await until(function () { return !!q('.infobox-overlay, .modal-prompt-overlay'); }, 4000);
    R.chk.breakdownButton = !!btn && opened && !detOpen();
    if (P.get('shot')) { qa('.infobox-overlay .close-lightbox, .infobox-overlay button').forEach(function (b) { if (/close/i.test(b.textContent + ' ' + (b.getAttribute('aria-label') || '') + ' ' + b.className)) b.click(); }); await sleep(200); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); } q('.pnb-card-title', cards()[li]).click(); await sleep(300); }
  };
  S.cdetph = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    q('.pnb-card-title', cards()[0]).click(); await sleep(200);
    var box = q('#pnbCardDetails .pnb-cdet-box'), r = box && box.getBoundingClientRect();
    R.info.ph = { w: innerWidth, h: innerHeight, r: r && [r.left, r.top, r.width, r.height] };
    var cw = document.documentElement.clientWidth;   // (the harness page keeps a scrollbar: the sheet fills the viewport beside it)
    R.chk.sheet = detOpen() && !!r && innerWidth < 600 && r.width >= cw - 2 && r.height >= innerHeight - 2 && r.left <= 1 && r.top <= 1;
    R.chk.noHScroll = document.documentElement.scrollWidth <= innerWidth + 1;
    if (!P.get('shot') && C().closeDetails) C().closeDetails();
  };
  // (cardword) a card's menu speaks of fields and leaves the grid-only items out; the table's own menu is untouched
  function labels(root) { return qa('.pnb-hm-item', root || menu()).map(function (i) { return text(q('.pnb-hm-label', i)) || text(i); }); }
  function heads(root) { return qa('.pnb-hm-head', root || menu()).map(text); }
  function labelOfAct(act, root) { var i = q('.pnb-hm-item[data-act="' + act + '"]', root || menu()); return i ? text(q('.pnb-hm-label', i)) : null; }
  function wordy(root) { var all = labels(root).concat(heads(root), qa('.pnb-hm-item[title]', root || menu()).map(function (i) { return i.getAttribute('title'); })); return all.filter(function (s) { return /column/i.test(s || ''); }); }
  S.cmword = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var c0 = cards()[0], ev = rclick(q('.pnb-card-pill[data-col="V_STATUS"]', c0)); await sleep(100);
    var a = acts(); R.info.acts = a; R.info.labels = labels();
    R.chk.gridOnlyHidden = !!menu() && ['width', 'rowHeight', 'freeze', 'unfreeze'].every(function (x) { return a.indexOf(x) < 0; }) && ['sortAsc', 'options', 'hide', 'move', 'calc', 'stats', 'show'].every(function (x) { return a.indexOf(x) >= 0; });
    R.info.wordy = wordy();
    R.chk.noColumnWord = !!menu() && wordy().length === 0 && labelOfAct('hide') === 'Hide this field' && labelOfAct('options') === 'Field options...' && labelOfAct('stats') === 'Field stats' && labelOfAct('calc') === 'Add a calculated field...' && labelOfAct('move') === 'Move field' && /^Group by this field/.test(labelOfAct('groupBy') || labelOfAct('groupByList') || '');
    R.chk.noDoubleSep = R.chk.gridOnlyHidden && !!menu() && !qa('#pnbHeadMenu .pnb-hm-sep + .pnb-hm-sep').length && !menu().firstElementChild.nextElementSibling.classList.contains('pnb-hm-sep');
    var sub = await openSub('move'); var ml = sub ? labels(sub) : []; R.info.moveLabels = ml;
    R.chk.moveLabels = same(ml.slice(0, 4), ['Move field up', 'Move field down', 'Move to top', 'Move to bottom']) && !!sub && wordy(sub).length === 0;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    // a move from a card's menu is the table's column move: the fields follow (V_LINK, the third guessed field, moves up past
    // V_DATE; the header's cells re-order without a render, so the cards must watch the header)
    var before = qa('.pnb-card-fields dd[data-col]', cards()[0]).map(function (d) { return d.getAttribute('data-col'); });
    ev = rclick(q('.pnb-card-fields dd[data-col="V_LINK"]', cards()[0])); await sleep(100);
    sub = await openSub('move'); var mr = sub ? q('.pnb-hm-item[data-act="move-left"]', sub) : null;
    if (mr) mr.click();
    await until(function () { var now = qa('.pnb-card-fields dd[data-col]', cards()[0]).map(function (d) { return d.getAttribute('data-col'); }); return !same(now, before); }, 5000);
    var after = qa('.pnb-card-fields dd[data-col]', cards()[0]).map(function (d) { return d.getAttribute('data-col'); });
    R.info.move = [before, after, colPos('V_LINK'), colPos('V_DATE'), !!mr, qa('#tableHeader th').map(function (t) { return t.getAttribute('data-colname'); }).slice(0, 8)];
    R.chk.moveReflected = same(before, ['V_NAME', 'V_DATE', 'V_LINK']) && same(after, ['V_NAME', 'V_LINK', 'V_DATE']) && colPos('V_LINK') === colPos('V_DATE') - 1;
    var toasted = await until(function () { return /Moved V_LINK (up|left)\./.test(document.body.innerText || ''); }, 3000);
    R.info.toast = (document.body.innerText.match(/Moved V_LINK [a-z ]+\./) || [null])[0];
    R.chk.moveToast = toasted && /Moved V_LINK up\./.test(document.body.innerText || '');   // the toast speaks of up, not left
    // Add a calculated field...: its places; Show field(s): its heading
    ev = rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[0])); await sleep(100);
    sub = await openSub('calc'); var cl = sub ? labels(sub) : [], ch = sub ? heads(sub) : []; R.info.calc = [ch, cl];
    R.chk.calcLabels = !!sub && same(cl.slice(0, 4), ['Above this field', 'Below this field', 'At the top', 'At the bottom']) && ch[0] === 'Add one, using this field' && wordy(sub).length === 0;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    ev = rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[0])); await sleep(100);
    sub = await openSub('show'); var sh = sub ? heads(sub) : [], sl = sub ? labels(sub) : []; R.info.show = [sh, sl];
    R.chk.subNoColumn = !!sub && sh[0] === 'Show a hidden field here' && sl.indexOf('Show only this field') >= 0 && sl.indexOf('Show all fields') >= 0 && wordy(sub).length === 0;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    // the table's own menu: every label as it was
    await pickView('table');
    var tdv = td(shownRows()[0], 'V_STATUS'); ev = rclick(tdv); await sleep(100);
    var ta = acts(); R.info.tableActs = ta;
    R.chk.tableUnchanged = !!menu() && ta.indexOf('width') >= 0 && ta.indexOf('rowHeight') >= 0 && labelOfAct('hide') === 'Hide this column' && labelOfAct('options') === 'Column options...' && labelOfAct('move') === 'Move column' && labelOfAct('calc') === 'Calculated column' && wordy().length > 0;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    await pickView('cards');
    if (P.get('shot')) { if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); } rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[2])); await sleep(150); await openSub('move'); await sleep(200); }
  };
  // (curl) the card view by URL parameter: ?cards=1|0 and ?cardsize=, the option off or on, the pref untouched; a view
  // link's cv / cz unlock the switch too; the builder's Open as cards option
  S.curl1 = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.switchShown = vis(sw()) && opt('cards').getAttribute('aria-checked') === 'true';
    R.chk.cardsOn = on() && !host().hidden && cards().length === 200 && same(cardRows(), shownRows().map(rowIdx));
    R.chk.sizeXl = C().size() === 'xl' && host().classList.contains('is-xl') && vis(sizeSel()) && sizeSel().value === 'xl';
    var st = C().state(); R.info.slots = st && st.slots;
    R.chk.guessed = !!st && st.slots && st.slots.title === 'V_ID' && st.slots.big === 'V_AMOUNT' && same(st.slots.fields, ['V_NAME', 'V_DATE', 'V_LINK']);
    R.chk.offeredNoOption = C().report() === null && C().offered() && !!C().asked && !!C().asked() && C().asked().cards === true;
    R.chk.prefUntouched = (prefs().lrfix || {}).view === undefined && (prefs().lrfix || {}).size === undefined;
    R.chk.stateNoLeak = !bsoCards();   // the report's saved state never gains the option from a visitor's URL
    await pickView('table');
    R.chk.switchWrites = !on() && (prefs().lrfix || {}).view === 'table' && vis(sw());
    if (P.get('shot')) { await pickView('cards'); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); } await sleep(300); }   // the cards by URL, for the picture
  };
  S.curl2 = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.paramWins = on() && (prefs().lrfix || {}).view === 'table';
    R.chk.prefStillTable = (prefs().lrfix || {}).view === 'table';
  };
  S.curl3 = async function () {
    await until(function () { return vis(sw()) && window.Penumbra.cardsHost.loaded(); }, 8000); await sleep(300);
    R.chk.tableForced = !on() && vis(sw()) && opt('table').getAttribute('aria-checked') === 'true' && (prefs().lrfix || {}).view === 'cards';
    R.chk.prefStillCards = (prefs().lrfix || {}).view === 'cards';
  };
  S.curl4 = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.linkUnlocks = on() && C().report() === null && C().offered() && window.PenumbraViewLink.active() && C().size() === 'compact' && host().classList.contains('is-compact');
    R.chk.prefUntouched = (prefs().lrfix || {}).view === undefined && (prefs().lrfix || {}).size === undefined;
  };
  S.cshare = async function () {
    await until(function () { return vis(sw()); }, 8000);
    var b0 = window.PenumbraViewLink.build(), d0 = window.PenumbraViewLink.decode(b0.token);
    R.chk.noCvOnTable = !on() && !!d0 && d0.cv === undefined && d0.cz === undefined;
    // (cmsize) no Open as cards: the builder takes no cards option - a table's link stays the table's, asked or not
    var b = window.PenumbraViewLink.build({ cards: true, size: 'large' }), d = window.PenumbraViewLink.decode(b.token);
    R.info.share = [d0, d];
    R.chk.optGone = !on() && !!d && d.cv === undefined && d.cz === undefined;
    // ...and the link to the view as seen (the email's As you see it now) carries the cards at the size they show
    await pickView('cards'); C().setSize('large'); await until(function () { return host().classList.contains('is-large'); }, 4000);
    var b2 = window.PenumbraViewLink.build(), d2 = window.PenumbraViewLink.decode(b2.token);
    R.info.seen = d2;
    R.chk.asSeenSize = on() && !!d2 && d2.cv === 1 && d2.cz === 'large' && (window.PenumbraViewLink.describe(b2) || []).some(function (x) { return /shown as large cards/.test(x); });
    C().setSize('standard'); await pickView('table');
  };
  S.gmenu = async function () {
    await until(function () { return on() && grps().length > 0; }, 10000);
    var g0 = grps()[0], tg = tog(0);
    var ev = rclick(tg); await sleep(80);
    var m = menu(), a = acts(); R.info.bandActs = a;
    R.chk.bandMenu = ev.defaultPrevented && !!m && text(q('.pnb-hm-name', m)) === gname(g0) && a.indexOf('gToggle') >= 0 && a.indexOf('gCollapseAll') >= 0 && a.indexOf('cardSize') >= 0 && a.indexOf('cardsTable') >= 0;
    R.info.bandWordy = wordy(); R.chk.bandNoColumn = !!m && wordy().length === 0 && a.length > 8;   // (cardword) a band's menu names no column either
    // the group's own item runs through the table's grouping: Collapse all folds every band in the cards
    q('.pnb-hm-item[data-act="gCollapseAll"]', m).click();
    await until(function () { return !menu() && grps().length > 0 && grps().every(shut); }, 5000);
    R.chk.bandActs = grps().every(shut) && wrappers().every(function (w) { return !w.classList.contains('open'); }) && cards().length === 0;
    // the keyboard on a band: Shift+F10 opens the group's menu, Esc back to the band
    tg = tog(0); tg.focus(); keyOn(tg, 'F10', true); await sleep(80);
    R.chk.bandKeyboard = !!menu() && menu().contains(document.activeElement) && acts().indexOf('gToggle') >= 0;
    keyOn(document.activeElement, 'Escape'); await sleep(80);
    R.chk.bandRefocus = !menu() && document.activeElement === tg;
    // a card's value inside a group: its column's menu, as in the flat view
    q('#expandAllGroups').click(); await until(function () { return cards().length > 0; }, 5000);
    var val = q('#pnbCardsHost .pnb-card .pnb-card-val[data-col]'); ev = rclick(val); await sleep(80);
    a = acts();
    R.chk.groupedValueMenu = ev.defaultPrevented && !!menu() && (a.indexOf('filterMenu') >= 0 || a.indexOf('cellFilter') >= 0) && a.indexOf('cardsTable') >= 0 && !!q('#groupedResultsContainer td.pnb-hm-cell');
    if (P.get('shot')) { if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); } rclick(tog(1)); await sleep(250); }
    else { keyOn(document.activeElement, 'Escape'); }
  };
  S.pmenu = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 8000);
    var cs = cards(), leaf = cs.filter(function (c) { return !c.classList.contains('is-total'); })[0], dd = q('.pnb-card-pvfields dd[data-pvc]', leaf);
    // (round T) the status bar's Configure cards over the tiles: shown, greyed, its reason under it
    var why = C().configWhyNot ? C().configWhyNot() : null, sb = q('#sbCardsConfig'), sn = q('#sbCardsCfgNote');
    R.info.segCfg = { why: why, hidden: sb && sb.hidden, dis: sb && sb.disabled, title: sb && sb.title, note: sn && !sn.hidden, desc: sb && sb.getAttribute('aria-describedby') };
    R.chk.segCfgOn = !why && !!sb && !sb.hidden && !sb.disabled && (!sn || sn.hidden) && !sb.getAttribute('aria-describedby');   // (pvcfg) over a pivot too: plain, no reason line (round T had it greyed)
    // a tile's value: the pivot's own menu for its cell (marked pnb-hm-for), the card's items after it
    var ev = rclick(dd); await sleep(80);
    var m = menu(), a = acts(), marked = q('#pivotResultTable td.pnb-hm-for');
    R.info.pvActs = a;
    var cfgIt = m ? q('.pnb-hm-item[data-act="cardConfig"]', m) : null, cfgOff = { dis: cfgIt && cfgIt.getAttribute('aria-disabled'), title: cfgIt && cfgIt.getAttribute('title') };   // (round T)
    R.chk.tileValueMenu = ev.defaultPrevented && !!m && !!marked && marked.hasAttribute('data-col-key') && pvCellText(marked) === text(dd) && a.indexOf('cardsTable') >= 0 && a.some(function (x) { return x !== 'cardSize' && x !== 'cardsTable'; });
    R.info.tileWordy = wordy(); R.chk.tileNoGrid = !!m && a.indexOf('pvFreeze') < 0 && a.indexOf('pvHighlight') < 0 && wordy().length === 0;   // (cardword; the harness pivot offers no value tools, so this guards the wording alone)
    // the tile's title: the row label's menu
    ev = rclick(q('.pnb-card-title', leaf)); await sleep(80);
    marked = q('#pivotResultTable td.pnb-hm-for'); a = acts(); R.info.pvLabelActs = a;
    R.info.pvLabel = { marked: marked ? marked.outerHTML.replace(/\s+/g, ' ').slice(0, 160) : null, title: menu() ? text(q('.pnb-hm-name', menu())) : null, labels: qa('td[data-row-field]', q('#pivotResultTable tbody tr[data-pivot-row]')).length };
    // (the engine's marker class on the cell must not redraw the tiles under the menu: the tile stays the same element)
    R.chk.tileLabelMenu = ev.defaultPrevented && !!menu() && !!marked && marked.hasAttribute('data-row-field') && a.indexOf('cardSize') >= 0 && leaf.isConnected && cards()[0] === cs[0];
    R.chk.tileSortOffered = (R.info.pvActs || []).indexOf('tileSortAsc') >= 0 && (R.info.pvActs || []).indexOf('tileSortDesc') >= 0 && a.indexOf('tileSortAsc') >= 0 && a.indexOf('tileSortDesc') >= 0;   // (round U) a nested pivot's value and title
    // the grand total tile: the pivot's menu has no cell for the tfoot - the card's own items alone
    var gtT = qa('#pnbCardsHost .pnb-card.is-total')[0] || cs[0];   // (gtlast) the total by its class: the last tile now
    ev = rclick(q('.pnb-card-title', gtT)); await sleep(80);
    a = acts(); R.info.pvTotalActs = a;
    R.chk.totalTileMenu = ev.defaultPrevented && !!menu() && a.indexOf('cardSize') >= 0 && a.indexOf('cardsTable') >= 0 && a[a.length - 1] === 'clearPrefs' && a.every(function (x) { return x === 'cardSize' || x === 'cardRowHeight' || x === 'cardsTable' || x === 'cardOpen' || x === 'cardLink' || x === 'cardConfig' || x === 'clearPrefs'; });   // (menufix: Clear all last)   // (round T: Configure cards greyed)   // (cdet: Open details joins the card's own items)
    // (round O) a tile value's white space: the tile's own menu - its row label's (not the value cell's)
    var wdd = q('.pnb-card-pvfields dd[data-pvc]', leaf), wtr = wdd ? textRect(wdd) : null, wr2 = wdd ? wdd.getBoundingClientRect() : null;
    if (wdd && wtr) { rclick(wdd, { x: Math.min(wr2.right - 2, wtr.right + 24), y: (wtr.top + wtr.bottom) / 2 }); await sleep(80); }
    var wmk = q('#pivotResultTable td.pnb-hm-for');
    R.info.pvWhite = { dd: !!wdd, text: wtr, box: wr2 ? [wr2.left, wr2.right] : null, marked: wmk ? wmk.outerHTML.slice(0, 80) : null };
    R.chk.tileWhiteLabel = !!wdd && !!wtr && wr2.right - 2 > wtr.right + 6 && !!menu() && !!wmk && wmk.hasAttribute('data-row-field');
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(60);
    rclick(q('.pnb-card-title', gtT)); await sleep(80);   // the total tile's menu again, for the steps after
    // (round N) no Configure cards over pivot tiles: the pivot draws them (menus, Quick actions, Settings > Cards)
    R.info.cfgOff = cfgOff;
    R.chk.tileConfigOn = !!cfgIt && cfgOff.dis !== 'true' && !why && !!C().canConfig && C().canConfig() && (!lay() || lay().hidden);   // (pvcfg) offered over the tiles
    // Show as table from a tile: the pivot table shows again
    q('.pnb-hm-item[data-act="cardsTable"]', menu()).click(); await until(function () { return !on(); }, 4000);
    R.chk.tileShowTable = !on() && !menu() && getComputedStyle(q('#pivotResultTable')).visibility !== 'hidden';
    var tis = C().tableItems({ th: q('#pivotResultTable thead th') }), sub = (tis && tis[0] && tis[0].items) ? tis[0].items() : [], tc = sub.filter(function (x) { return x && x.act === 'showCardsConfig'; })[0];
    R.info.tableCfg = tc ? { dis: tc.disabled, why: tc.why } : null;
    R.chk.tableCfgOn = !!tc && !tc.disabled && typeof tc.run === 'function';   // (pvcfg)
    if (P.get('shot')) {   // the tiles with a value's menu open, for the picture
      await pickView('cards'); if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); }
      var sdd = q('.pnb-card:not(.is-total) .pnb-card-pvfields dd[data-pvc]'); if (sdd) rclick(sdd); await sleep(250);
    }
  };

  // (cardnotes) the Notes column in the card: the journal's REAL painter, list, composer and handlers (main.js), over a
  // fake manage_journal.php (add / edit / delete / row_notes) - the harness has no journal of its own
  var JS = null;   // the fake server: row key -> notes (oldest first), and what was asked of it
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fakeJournal() {
    var J = window.jQuery, real = J.ajax, seq = 500;
    JS = { notes: Object.create(null), log: [] };
    J.ajax = function (a, b) {
      var o = (typeof a === 'string') ? J.extend({ url: a }, b || {}) : (a || {}), url = String(o.url || '');
      if (url.indexOf('manage_journal.php') !== 0) return real.apply(this, arguments);
      var body = {}; try { body = (typeof o.data === 'string') ? JSON.parse(o.data) : {}; } catch (e) { }
      var act = body.action || ((/[?&]action=([a-z_]+)/.exec(url) || [])[1]) || '', resp = { status: 'error', message: 'not in the harness' }, i, k;
      JS.log.push({ act: act, body: body });
      if (act === 'add' && JS.failAdd) {   // (2026-12-23, fsweep) the server answers that it could not, after so many ms
        var fd = J.Deferred(), fp = fd.promise();
        setTimeout(function () { fd.reject({ status: 500, responseText: '{"status":"error","message":"Failed to save note."}', getResponseHeader: function () { return null; } }, 'error', 'Internal Server Error'); }, JS.failAdd);
        fp.abort = function () { }; return fp;
      }
      if (act === 'add') {
        var n = { ID: ++seq, NOTE_TEXT: body.note_text, CREATED_BY: 'harness', AUTHOR_NAME: 'Harness User', CREATED_AT: '2026-10-29 12:' + pad2(seq % 60) + ':00', PARENT_ID: body.parent_id || null };
        (JS.notes[body.row_key] = JS.notes[body.row_key] || []).push(n);
        resp = { status: 'success', id: n.ID, mention_results: [], reply_results: [] };
      } else if (act === 'edit' || act === 'delete') {
        for (k in JS.notes) for (i = 0; i < JS.notes[k].length; i++) if (String(JS.notes[k][i].ID) === String(body.note_id)) {
          if (act === 'edit') JS.notes[k][i].NOTE_TEXT = body.note_text; else JS.notes[k].splice(i, 1);
          resp = { status: 'success', mention_results: [] }; break;
        }
      } else if (act === 'row_notes') {
        var notes = {}, counts = {};
        for (k in JS.notes) if (JS.notes[k].length) { notes[k] = JS.notes[k].map(function (x) { return J.extend({}, x); }); counts[k] = JS.notes[k].length; }
        resp = { status: 'success', notes: notes, counts: counts, ver: 'v' + seq };
      }
      var d = J.Deferred();
      setTimeout(function () { try { if (o.success) o.success(resp); } catch (e) { } d.resolve(resp, 'success', { status: 200 }); }, 15);
      var pr = d.promise(); pr.abort = function () { }; return pr;
    };
  }
  async function loadNotes() { await new Promise(function (r) { window.Penumbra.loadJournalRowNotes(function () { r(); }); }); await sleep(300); }
  // Row notes on, keyed by V_ID, as a state landing would set them; the Notes column painted by the journal's own pass
  async function journalOn() {
    fakeJournal();
    window.confirm = function () { return true; };
    window._penumbraJournalHidden = false;   // (the harness starts with the journal off)
    window._penumbraJournalRowNotes = true;
    window._penumbraJournalKeyColumns = ['V_ID'];
    if (window.Penumbra.journalMarkLoadedKey) window.Penumbra.journalMarkLoadedKey();
    window._penumbraToggleState = {};
    await loadNotes();
  }
  function keyOfRow(tr) { var b = tr ? tr.querySelector('.journal-notes-btn') : null; return b ? b.getAttribute('data-row-key') : null; }
  var LONG = 'The sponsor asked for a revised budget justification covering the equipment line, the travel line and the subaward; '
    + 'we agreed to send it by Friday, with the cost share letter from the department and the updated biosketches for both co-investigators.';
  function seed(k1, k2) {
    JS.notes[k1] = [{ ID: 11, NOTE_TEXT: 'Called the sponsor about the budget.', CREATED_BY: 'jdoe', AUTHOR_NAME: 'Jane Doe', CREATED_AT: '2026-10-20 09:00:00', PARENT_ID: null },
                    { ID: 12, NOTE_TEXT: LONG, CREATED_BY: 'harness', AUTHOR_NAME: 'Harness User', CREATED_AT: '2026-10-21 10:00:00', PARENT_ID: null }];
    if (k2) JS.notes[k2] = [{ ID: 21, NOTE_TEXT: 'Waiting on the PI.', CREATED_BY: 'jdoe', AUTHOR_NAME: 'Jane Doe', CREATED_AT: '2026-10-22 11:00:00', PARENT_ID: null }];
  }
  function panelOf(card) { return card ? q('.pnb-card-notes .journal-rownote-inline', card) : null; }
  function items(p) { return p ? qa(':scope > .journal-rownote-list .journal-rownote-item', p) : []; }
  function itemTexts(p) { return items(p).map(function (it) { return text(q('.journal-rownote-text', it)); }); }
  function inputOf(p) { return p ? q(':scope > .journal-rownote-compose .journal-rownote-input', p) : null; }
  function typeIn(el, t) { if (el._mentionMf && el._mentionMf.setText) el._mentionMf.setText(t); else { el.textContent = t; el.dispatchEvent(new Event('input', { bubbles: true })); } }
  function noteCardOpen() { return !!q('.journal-pvnote-card'); }
  function lastAct() { return JS.log.length ? JS.log[JS.log.length - 1] : null; }
  function acted(a) { return JS.log.filter(function (x) { return x.act === a; }); }
  function cardFor(tr) { var i = rowIdx(tr); return cards().filter(function (c) { return parseInt(c.getAttribute('data-row'), 10) === i; })[0] || null; }
  S.cnote = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    await journalOn();
    // the journal painting its Notes column in redraws the cards with it: a panel on every card, never the button
    await until(function () { return cards().length > 0 && cards().every(function (c) { return !!panelOf(c); }); }, 4000);
    var cs0 = cards();
    R.chk.autoDraw = !!fth('__JOURNAL_NOTES') && cs0.length > 0 && cs0.every(function (c) { return !!panelOf(c) && !q('.journal-notes-btn', c); });
    R.info.auto = { col: !!fth('__JOURNAL_NOTES'), cards: cs0.length, panels: qa('#pnbCardsHost .journal-rownote-inline').length, btns: qa('#pnbCardsHost .journal-notes-btn').length };
    var rows = shownRows(), k1 = keyOfRow(rows[1]), k2 = keyOfRow(rows[2]), c1 = cardFor(rows[1]);
    seed(k1, k2);
    await loadNotes();
    // the notes read again: the same card's panel follows (no redraw)
    var p1 = panelOf(c1), p2 = panelOf(cardFor(rows[2]));
    R.chk.refreshFollows = !!c1 && c1.isConnected && items(p1).length === 2 && items(p2).length === 1 && text(q('.journal-rownote-inlinecount', p1)) === '2';
    R.info.refresh = { k1: k1, c1: !!c1, conn: !!c1 && c1.isConnected, n1: items(p1).length, n2: items(p2).length };
    // (cfb8, the user: card settings not honoured in the email) the emailed cards carry each row's notes, as the card shows
    // them (the table's email cell: author and text), under the column's name; a Small card none (it shows none)
    var nx0 = window._penumbraJournalNotesExport; window._penumbraJournalNotesExport = true;   // (csweep3) the report sends its notes
    var mtx = mailBox(C().emailHtml({})).textContent, mtc = mailBox(C().emailHtml({ size: 'compact' })).textContent;
    window._penumbraJournalNotesExport = false;
    var mtoff = mailBox(C().emailHtml({})).textContent;
    window._penumbraJournalNotesExport = nx0;
    R.chk.mailNotesOff = mtoff.indexOf(LONG.slice(0, 30)) < 0 && mtx.indexOf(LONG.slice(0, 30)) >= 0;   // (csweep3) not sent: none on the emailed cards
    R.info.mailNotes = { has: mtx.indexOf(LONG.slice(0, 30)) >= 0, lbl: mtx.indexOf(thName('__JOURNAL_NOTES')) >= 0, small: mtc.indexOf(LONG.slice(0, 30)) >= 0 };
    R.chk.mailNotes = mtx.indexOf(LONG.slice(0, 30)) >= 0 && mtx.indexOf(thName('__JOURNAL_NOTES')) >= 0 && mtc.indexOf(LONG.slice(0, 30)) < 0;
    // every note in full: no cut text, no scroll box of its own
    var lt = items(p1)[1] ? q('.journal-rownote-text', items(p1)[1]) : null, ls = p1 ? q(':scope > .journal-rownote-list', p1) : null;
    R.chk.fullText = !!lt && text(lt) === LONG && lt.scrollHeight <= lt.clientHeight + 1 && !!ls && ls.scrollHeight <= ls.clientHeight + 1 && getComputedStyle(ls).overflowY === 'visible' && lt.getBoundingClientRect().height > 30;
    R.chk.label = !!p1 && text(q('.journal-rownote-inlinelbl', p1)) === thName('__JOURNAL_NOTES') && !!text(q('.journal-rownote-inlinelbl', p1));
    R.info.label = [p1 ? text(q('.journal-rownote-inlinelbl', p1)) : null, thName('__JOURNAL_NOTES')];
    // the usual buttons: Reply on each, Edit on your own newest, the x for an admin; Add a note
    var i11 = items(p1)[0], i12 = items(p1)[1];
    R.chk.buttons = !!i11 && !!i12 && !!q('.journal-rownote-reply-btn', i11) && !q('.journal-rownote-edit-btn', i11) && !!q('.journal-rownote-del', i11)
      && !!q('.journal-rownote-reply-btn', i12) && !!q('.journal-rownote-edit-btn', i12) && !!q('.journal-rownote-del', i12) && !!q('.journal-rownote-addbtn', p1);
    // (cdel, the user: no accidental delete while browsing) on a card no x shows - a note's, a Shared note's file's (the
    // details window keeps them: cnotedet delInDetails)
    var dx1 = q('.journal-rownote-del', i11), fx = document.createElement('button'), fxw = document.createElement('span'); fx.className = 'pnb-sharednote-filedel'; fxw.className = 'pnb-sharednote-file'; fxw.appendChild(fx); p1.appendChild(fxw);
    R.chk.noDelOnCard = !!dx1 && getComputedStyle(dx1).display === 'none' && getComputedStyle(q('.journal-rownote-del', i12)).display === 'none' && getComputedStyle(fx).display === 'none';
    fxw.remove();
    // (cdel, the user) a link in a note (and in a Shared note's text) wears the theme's link colour; a file's chip its own
    // (the text's colour)
    var t11c = i11 ? q('.journal-rownote-text', i11) : null, ln = document.createElement('a'), chp = document.createElement('a'), sht = document.createElement('div'), ln2 = document.createElement('a'), prb = document.createElement('span');
    ln.href = 'https://example.test/'; ln.textContent = 'example.test'; chp.className = 'journal-attach-chip'; chp.href = '#'; chp.textContent = 'file.txt';
    sht.className = 'pnb-sharednote-text'; ln2.href = 'https://example.test/2'; ln2.textContent = 'two'; sht.appendChild(ln2);
    prb.style.color = 'var(--brand-text, var(--brand-primary, #336699))'; prb.textContent = '.';
    if (t11c) { t11c.appendChild(ln); t11c.appendChild(chp); t11c.appendChild(prb); p1.appendChild(sht); }
    var brandC = getComputedStyle(prb).color, mainC = getComputedStyle(t11c || document.body).color;
    R.info.links = { link: getComputedStyle(ln).color, shared: getComputedStyle(ln2).color, chip: getComputedStyle(chp).color, brand: brandC, text: mainC, danger: getComputedStyle(document.body).getPropertyValue('--accent-danger') };
    R.chk.linkThemed = !!t11c && getComputedStyle(ln).color === brandC && getComputedStyle(ln2).color === brandC && getComputedStyle(chp).color !== brandC && brandC !== 'rgb(204, 0, 0)';
    ln.remove(); chp.remove(); prb.remove(); sht.remove();
    // (round I) a note is a line of text: a short one's author, text and age on one line; a long one wraps under its author
    var a11 = i11 ? q('.journal-rownote-author', i11) : null, t11 = i11 ? q('.journal-rownote-text', i11) : null, w11 = i11 ? q('.journal-rownote-when', i11) : null;
    var a12 = i12 ? q('.journal-rownote-author', i12) : null, rs12 = lt ? lt.getClientRects() : [];
    function topOf(el) { return el.getClientRects()[0].top; }
    R.chk.oneLine = !!a11 && !!t11 && !!w11 && Math.abs(topOf(a11) - topOf(t11)) < 4 && Math.abs(topOf(a11) - topOf(w11)) < 6 && !!q('.journal-rownote-meta', i11)
      && !!a12 && rs12.length > 2 && Math.abs(rs12[0].top - topOf(a12)) < 4 && rs12[rs12.length - 1].left < a12.getBoundingClientRect().left + 4;
    R.info.oneLine = { a: a11 ? topOf(a11) : null, t: t11 ? topOf(t11) : null, w: w11 ? topOf(w11) : null, rects: rs12.length, lastLeft: rs12.length ? Math.round(rs12[rs12.length - 1].left) : null, authLeft: a12 ? Math.round(a12.getBoundingClientRect().left) : null };
    // ...its Reply / Edit / x quiet icons: no frame, no fill (wcag mod 2026-11-07: no longer faint at rest)
    document.body.classList.add('theme-light-sepia');
    var rb = i12 ? q('.journal-rownote-reply-btn', i12) : null, rcs = rb ? getComputedStyle(rb) : null, act12 = i12 ? q('.journal-rownote-act', i12) : null;
    R.chk.quietIcons = !!rb && !!q('svg', rb) && !text(rb) && /Reply/.test(rb.getAttribute('aria-label') || '') && parseFloat(rcs.borderTopWidth) === 0
      && (rcs.backgroundColor === 'rgba(0, 0, 0, 0)' || rcs.backgroundColor === 'transparent') && !!act12 && parseFloat(getComputedStyle(act12).opacity) === 1;   // (wcag mod 2026-11-07, M3) full opacity at rest now (dimmed they fell under 3:1)
    R.info.icons = rcs ? { border: rcs.borderTopWidth, bg: rcs.backgroundColor, op: act12 ? getComputedStyle(act12).opacity : null } : null;
    document.body.classList.remove('theme-light-sepia');
    // (round I) Consistent Row Height on (the Settings switch; the harness starts with it off): the tall card kept to the
    // Standard height, faded under Show all
    var rx0 = q('#spRowExpandToggle');
    if (rx0 && !rx0.checked) { rx0.checked = true; rx0.dispatchEvent(new Event('change', { bubbles: true })); }
    await until(function () { return host().style.getPropertyValue('--pnb-card-cap') === '300px'; }, 3000);
    var mb1 = q(':scope > .pnb-card-more', c1);
    await until(function () { return c1.classList.contains('is-clipped'); }, 2000);
    mb1 = q(':scope > .pnb-card-more', c1);
    R.chk.capConsistent = c1.classList.contains('is-clipped') && c1.offsetHeight <= 300 + 26 && c1.offsetHeight < c1.scrollHeight && !!mb1 && text(mb1) === 'Show all' && host().style.getPropertyValue('--pnb-card-cap') === '300px';
    R.info.cap = { h: c1.offsetHeight, sh: c1.scrollHeight, cls: c1.className, cap: host().style.getPropertyValue('--pnb-card-cap') };
    if (mb1) { mb1.focus(); await sleep(80); }   // (linkpos) the button's focus alone leaves the card cut: its click toggles
    R.chk.focusKeepsClipped = !!mb1 && !c1.classList.contains('is-open') && c1.classList.contains('is-clipped');
    if (mb1) mb1.click(); await sleep(120);
    var openOk = c1.classList.contains('is-open') && c1.offsetHeight > 300 + 26 && !!q(':scope > .pnb-card-more', c1) && text(q(':scope > .pnb-card-more', c1)) === 'Show less' && !detOpen();
    if (q(':scope > .pnb-card-more', c1)) q(':scope > .pnb-card-more', c1).click(); await sleep(120);
    R.chk.showAll = openOk && c1.classList.contains('is-clipped') && !c1.classList.contains('is-open') && c1.offsetHeight <= 300 + 26;
    // (cfb8, the user) the notes are part of the card: a click on a note's text (one a double-click does not edit) opens the
    // card's details, as a click on the notes' white space does; a note of yours waits a double-click out (two clicks: no details)
    function clickD(el, d) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: d, view: window })); }
    var t11b = i11 ? q('.journal-rownote-text', i11) : null;
    if (t11b) clickD(t11b, 1); await sleep(450);
    var opened1 = detOpen(); if (opened1) { C().closeDetails(); await sleep(150); }
    if (p1) clickD(p1, 1); await sleep(450);
    var opened2 = detOpen(); if (opened2) { C().closeDetails(); await sleep(150); }
    R.info.noteClicks = [opened1, opened2];
    R.chk.textClickOpens = !!t11b && opened1 && opened2;
    if (lt) { clickD(lt, 1); clickD(lt, 2); } await sleep(500);
    R.chk.dblWaits = !!lt && !detOpen();
    if (detOpen()) { C().closeDetails(); await sleep(150); }
    // (cfb8, the user) the head on a card: "Notes" dotted and a pencil after it (the words hidden, the button's name kept); a
    // click on the word opens the box, as the pencil does
    var ab0 = q('.journal-rownote-addbtn', p1), lb0 = q('.journal-rownote-inlinelbl', p1), pen0 = ab0 ? q('.journal-rownote-pencil', ab0) : null, tx0 = ab0 ? q('.journal-rownote-btntxt', ab0) : null, lcs0 = lb0 ? getComputedStyle(lb0) : null;
    function shown(el) { return !!el && el.offsetWidth > 0 && getComputedStyle(el).display !== 'none'; }   // (vis() refuses any [hidden]: the pencil carries one the card's css overrides)
    R.info.head = { pen: pen0 ? shown(pen0) : null, txt: tx0 ? getComputedStyle(tx0).display : null, deco: lcs0 ? lcs0.textDecorationStyle + ' ' + lcs0.textDecorationLine : null, cur: lcs0 ? lcs0.cursor : null, border: ab0 ? getComputedStyle(ab0).borderTopWidth : null };
    R.chk.pencilHead = shown(pen0) && !!tx0 && getComputedStyle(tx0).display === 'none' && ab0.getAttribute('aria-label') === 'Add a note' && parseFloat(getComputedStyle(ab0).borderTopWidth) === 0
      && !!lcs0 && lcs0.textDecorationStyle === 'dotted' && lcs0.cursor === 'pointer' && pen0.getBoundingClientRect().left >= lb0.getBoundingClientRect().right;
    if (lb0) clickD(lb0, 1); await sleep(150);
    var inL = inputOf(p1);
    R.chk.labelAdds = !!inL && p1.classList.contains('is-composing') && !detOpen() && document.activeElement === inL;
    if (inL) { keyOn(inL, 'Escape'); await sleep(120); }
    // (cfb8, the user) a right-click on the notes' white space is the card's menu (its Card size in Small / Medium words); on a
    // note's text the browser's own (copy)
    rclick(p1); await sleep(150);
    var nm0 = acts(); R.info.notesMenu = nm0;
    var menuOk = !!menu() && vis(menu()) && nm0.indexOf('cardSize') >= 0;
    var szs = await openSub('cardSize'), szw = szs ? labels(szs) : [];
    R.info.sizeWords = szw;
    R.chk.sizeWords = szw.join('|') === 'Small|Medium|Large|Extra large';
    if (menu() && vis(menu())) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    if (menu() && vis(menu())) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    var ev2 = t11b ? rclick(t11b) : null; await sleep(100);
    R.chk.notesMenu = menuOk && !!ev2 && !ev2.defaultPrevented;
    if (menu() && vis(menu())) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    // (cfb8, the user) the Shared note's card-menu item: Edit note...
    var modeWas = window._penumbraJournalNotesMode; window._penumbraJournalNotesMode = 'shared';
    rclick(q('.pnb-card-title', c1)); await sleep(150);
    var am0 = acts(), al0 = labels(), ai0 = am0.indexOf('addNote');
    R.info.sharedLbl = ai0 >= 0 ? al0[ai0] : am0;
    R.chk.sharedEditLabel = ai0 >= 0 && al0[ai0] === 'Edit note...';
    if (menu() && vis(menu())) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    window._penumbraJournalNotesMode = modeWas;
    if (C().noteCard && C().noteCard()) { keyOn(c1, 'Escape'); await sleep(80); }   // the clicks above selected a card: none, as before them
    // Add a note: the composer IN the card, focused; never the floating note card
    q('.journal-rownote-addbtn', p1).click(); await sleep(120);
    var in1 = inputOf(p1);
    R.chk.addOpens = !!in1 && p1.classList.contains('is-composing') && c1.contains(in1) && document.activeElement === in1 && !noteCardOpen() && !detOpen();
    // (round I) the box opened in the cut-off part: the card shows whole
    await until(function () { return c1.classList.contains('is-open'); }, 1500);
    R.chk.composeOpens = c1.classList.contains('is-open') && !!in1 && in1.getBoundingClientRect().bottom <= c1.getBoundingClientRect().bottom;
    // (cfb8, the user) on a Medium card the box takes the card's width and its buttons go across under it: Attach on the left,
    // Cancel and Post on the right, in one line
    var cmp1 = in1 ? in1.closest('.journal-rownote-compose') : null, atb = cmp1 ? q('.journal-attach-btn', cmp1) : null, cnb = cmp1 ? q('.journal-rownote-inlinecancel', cmp1) : null, pob = cmp1 ? q('.journal-rownote-post', cmp1) : null;
    function rcb(el) { return el.getBoundingClientRect(); }
    R.info.btns = (atb && cnb && pob) ? { inB: Math.round(rcb(in1).bottom), inW: Math.round(rcb(in1).width), cW: Math.round(rcb(cmp1).width), a: [Math.round(rcb(atb).left), Math.round(rcb(atb).top)], c: [Math.round(rcb(cnb).left), Math.round(rcb(cnb).top)], p: [Math.round(rcb(pob).left), Math.round(rcb(pob).top)] } : null;
    R.chk.btnsUnder = C().size() === 'standard' && !!atb && !!cnb && !!pob && rcb(pob).top >= rcb(in1).bottom - 1 && Math.abs(rcb(cnb).top - rcb(pob).top) < 3 && Math.abs(rcb(atb).top - rcb(pob).top) < 3
      && rcb(atb).right < rcb(cnb).left && rcb(cnb).right <= rcb(pob).left + 1 && rcb(in1).width >= rcb(cmp1).width - 2;
    R.info.composeOpens = { cls: c1.className, inB: in1 ? Math.round(in1.getBoundingClientRect().bottom) : null, cB: Math.round(c1.getBoundingClientRect().bottom), act: document.activeElement ? document.activeElement.className : null };
    // Escape folds it away, the text kept: Add a note brings it back
    typeIn(in1, 'Draft one'); await sleep(60);
    keyOn(in1, 'Escape'); await sleep(120);
    var closed = !inputOf(p1) && !p1.classList.contains('is-composing') && document.activeElement === q('.journal-rownote-addbtn', p1);
    q('.journal-rownote-addbtn', p1).click(); await sleep(120);
    in1 = inputOf(p1);
    R.chk.escKeeps = closed && !!in1 && text(in1) === 'Draft one';
    // a redraw while writing: the composer, its text and the focus carried into the new card
    C().redraw(); await sleep(120);
    var c1b = cardFor(rows[1]), p1b = panelOf(c1b), in1b = inputOf(p1b);
    R.chk.carried = !!c1b && c1b !== c1 && !!in1b && text(in1b) === 'Draft one' && document.activeElement === in1b && p1b.classList.contains('is-composing');
    R.info.carried = { newCard: !!c1b && c1b !== c1, input: !!in1b, txt: in1b ? text(in1b) : null, focus: document.activeElement ? document.activeElement.className : null };
    // (2026-12-23, ntsweep) the table picked while it is being written: it is the row's draft, back with the next Add a note (an older one was)
    if (in1b) typeIn(in1b, 'Draft one, and more'); await sleep(60);
    C().set('table'); await sleep(200); C().set('cards');
    await until(function () { return cards().length > 0 && !!panelOf(cardFor(rows[1])); }, 4000);
    p1b = panelOf(cardFor(rows[1])); if (p1b && !inputOf(p1b)) { q('.journal-rownote-addbtn', p1b).click(); await sleep(150); }
    p1b = panelOf(cardFor(rows[1])); in1b = inputOf(p1b);
    R.chk.tableKeeps = !!in1b && text(in1b) === 'Draft one, and more'; R.info.tableKeeps = in1b ? text(in1b) : null;
    if (in1b) typeIn(in1b, 'Draft one'); await sleep(60);
    // Post: the note lands in the card's list, the composer folds away
    var badShape = false, shapeMo = new MutationObserver(function () {
      qa('.journal-rownote-item', q(':scope > .journal-rownote-list', p1b)).forEach(function (it) { if (!q(':scope > .journal-rownote-meta', it)) badShape = true; });
    });
    shapeMo.observe(q(':scope > .journal-rownote-list', p1b), { childList: true, subtree: true });
    q('.journal-rownote-post', p1b).click();
    await until(function () { var p = panelOf(cardFor(rows[1])); return acted('add').length === 1 && items(p).length === 3 && !inputOf(p) && text(q('.journal-rownote-inlinecount', p)) === '3'; }, 5000);   // (2026-12-06) ...and its count
    var p1c = panelOf(cardFor(rows[1]));
    R.chk.post = acted('add').length === 1 && acted('add')[0].body.row_key === k1 && acted('add')[0].body.note_text === 'Draft one' && itemTexts(p1c)[2] === 'Draft one'
      && !inputOf(p1c) && text(q('.journal-rownote-inlinecount', p1c)) === '3' && !noteCardOpen();
    // a card beside a taller one (its notes) keeps its parts together at the top: no gaps spread through it
    var c0 = cardFor(rows[0]), c1p = cardFor(rows[1]), sameRow = !!c0 && !!c1p && c0.offsetTop === c1p.offsetTop;
    var tt0 = c0 ? q('.pnb-card-title', c0) : null, bg0 = c0 ? q('.pnb-card-big', c0) : null;
    R.chk.topAligned = sameRow && c1p.offsetHeight > 0 && c0.offsetHeight >= c0.scrollHeight - 1 && (c0.offsetHeight > 200 || host().classList.contains('is-packed')) && !!tt0 && !!bg0 && bg0.getBoundingClientRect().top - tt0.getBoundingClientRect().bottom < 16;
    R.info.top = { sameRow: sameRow, h: c0 ? [c0.offsetHeight, c1p.offsetHeight] : null, gap: (tt0 && bg0) ? Math.round(bg0.getBoundingClientRect().top - tt0.getBoundingClientRect().bottom) : null };
    shapeMo.disconnect();
    // (round J) every note of yours can be edited, not only the newest: the older one (12) and the new one both offer Edit
    var o12 = items(p1c).filter(function (it) { return it.getAttribute('data-note-id') === '12'; })[0], oNew = items(p1c)[2];
    R.chk.editOlder = !!o12 && !!q('.journal-rownote-edit-btn', o12) && !!oNew && !!q('.journal-rownote-edit-btn', oNew) && !q('.journal-rownote-edit-btn', items(p1c)[0]);
    R.chk.postKeepsShape = !badShape && items(p1c).length === 3 && items(p1c).every(function (it) { return !!q(':scope > .journal-rownote-meta', it); });
    R.info.post = { adds: acted('add').length, n: items(p1c).length, texts: itemTexts(p1c).map(function (s) { return (s || '').slice(0, 20); }), composing: !!inputOf(p1c) };
    // Reply to the first note: the banner names its author, the post goes under it
    q('.journal-rownote-reply-btn', items(p1c)[0]).click(); await sleep(120);
    var inR = inputOf(p1c), ban = q('.journal-rownote-reply-banner', p1c);
    var banOk = !!inR && !!ban && /Jane Doe/.test(text(ban));
    typeIn(inR, 'A reply in the card'); q('.journal-rownote-post', p1c).click();
    await until(function () { var p = panelOf(cardFor(rows[1])); return acted('add').length === 2 && items(p).length === 4; }, 5000);
    var p1d = panelOf(cardFor(rows[1])), rep = items(p1d).filter(function (it) { return it.classList.contains('journal-rownote-reply'); })[0];
    R.chk.reply = banOk && acted('add').length === 2 && String(acted('add')[1].body.parent_id) === '11' && !!rep && text(q('.journal-rownote-text', rep)) === 'A reply in the card';
    // Edit your newest (the reply): the composer takes its text, Save writes it back
    var eb = rep ? q('.journal-rownote-edit-btn', rep) : null;
    if (eb) eb.click(); await sleep(120);
    var inE = inputOf(p1d), saveLbl = text(q('.journal-rownote-post', p1d));
    var editOpen = !!inE && text(inE) === 'A reply in the card' && saveLbl === 'Save';
    if (inE) { typeIn(inE, 'An edited reply'); q('.journal-rownote-post', p1d).click(); }
    await until(function () { var p = panelOf(cardFor(rows[1])); return acted('edit').length === 1 && itemTexts(p).indexOf('An edited reply') >= 0; }, 5000);
    var p1e = panelOf(cardFor(rows[1]));
    R.chk.edit = !!eb && editOpen && acted('edit').length === 1 && String(acted('edit')[0].body.note_id) === String(rep.getAttribute('data-note-id')) && itemTexts(p1e).indexOf('An edited reply') >= 0 && !inputOf(p1e);
    R.info.edit = { eb: !!eb, open: editOpen, lbl: saveLbl, edits: acted('edit').length };
    // x deletes it
    var rep2 = items(p1e).filter(function (it) { return it.classList.contains('journal-rownote-reply'); })[0], db = rep2 ? q('.journal-rownote-del', rep2) : null;
    if (db) db.click();
    await until(function () { var p = panelOf(cardFor(rows[1])); return acted('delete').length === 1 && items(p).length === 3; }, 5000);
    R.chk.del = !!db && acted('delete').length === 1 && items(panelOf(cardFor(rows[1]))).length === 3 && itemTexts(panelOf(cardFor(rows[1]))).indexOf('An edited reply') < 0;
    // (round I) a double-click on your own newest note edits it
    var pDb = panelOf(cardFor(rows[1])), mine = items(pDb).filter(function (it) { return it.classList.contains('is-editable'); })[0];
    if (mine) q('.journal-rownote-text', mine).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    await sleep(120);
    var inDb = inputOf(panelOf(cardFor(rows[1])));
    R.chk.dblEdit = !!mine && !!inDb && text(inDb) === text(q('.journal-rownote-text', mine)) && text(q('.journal-rownote-post', panelOf(cardFor(rows[1])))) === 'Save';
    if (inDb) { keyOn(inDb, 'Escape'); await sleep(100); }
    // a card's menu: Add a note to this row... writes in the card
    var c2 = cardFor(rows[2]), ev = rclickWhite(c2); await sleep(100);   // (cfix) the card's padding, not a label
    var an = menu() ? q('.pnb-hm-item[data-act="addNote"]', menu()) : null;
    if (an) an.click(); await sleep(150);
    var p2b = panelOf(cardFor(rows[2]));
    R.chk.menuAddNote = !!an && !!inputOf(p2b) && document.activeElement === inputOf(p2b) && !noteCardOpen();
    R.chk.cardWording = !!an && /this card/.test(text(an)) && !/this row/.test(text(an));   // (round I)
    R.info.anLabel = an ? text(an) : null;
    R.info.menu = { acts: acts(), an: !!an };
    if (menu()) keyOn(document.activeElement, 'Escape');
    if (inputOf(p2b)) { keyOn(inputOf(p2b), 'Escape'); await sleep(80); }
    // Quick actions' add a note: the selected card
    var none = C().noteCard ? C().noteCard() : 'no api';
    var c3 = cardFor(rows[3]); c3.focus(); keyOn(c3, ' '); await sleep(60);
    var nc = C().noteCard ? C().noteCard() : null, took = nc && C().addNote('From quick actions'); await sleep(150);
    var p3 = panelOf(cardFor(rows[3]));
    R.chk.paletteNote = none === null && !!nc && nc.title === text(q('.pnb-card-title', c3)) && !!took && !!inputOf(p3) && text(inputOf(p3)) === 'From quick actions';
    if (inputOf(p3)) { keyOn(inputOf(p3), 'Escape'); await sleep(80); }
    // (round I) Consistent Row Height off (the Settings switch): the cap is the window's, the 3-note card whole
    var rx = q('#spRowExpandToggle');
    if (rx) { rx.checked = false; rx.dispatchEvent(new Event('change', { bubbles: true })); }
    await until(function () { return host().style.getPropertyValue('--pnb-card-cap') === (window.innerHeight - 140) + 'px'; }, 3000);
    var c1x = cardFor(rows[1]);
    R.chk.capOff = !!rx && document.body.classList.contains('disable-auto-expand') && host().style.getPropertyValue('--pnb-card-cap') === 'none' && !!c1x && !c1x.classList.contains('is-clipped');
    R.info.capOff = { rx: !!rx, cap: host().style.getPropertyValue('--pnb-card-cap'), vh: window.innerHeight, cls: c1x ? c1x.className : null };
    if (rx) { rx.checked = true; rx.dispatchEvent(new Event('change', { bubbles: true })); await sleep(250); }
    // a Notes column the viewer hid: no notes on the cards, as no hidden column
    var nth = fth('__JOURNAL_NOTES'), before = qa('#pnbCardsHost .journal-rownote-inline').length;
    if (nth) { nth.style.display = 'none'; C().redraw(); await sleep(100); }
    R.chk.hiddenNone = !!nth && before > 0 && qa('#pnbCardsHost .journal-rownote-inline').length === 0 && cards().length > 0;
    if (nth) { nth.style.display = ''; C().redraw(); await sleep(100); }
    // (2026-11-19, mut4) topAligned again with Pack the cards OFF. Packed cards (the default since cfix cc6fc06, 2026-10-31)
    // are never stretched (align-items: start), so the check above could not see the card's align-content go: m-notetop
    // survived. In rows, the short card IS stretched to its neighbour with the notes: its parts must still sit at the top.
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var pkT = q('#pnbCcfgPack'), wasT = !!pkT && pkT.checked;
    if (wasT) flip(pkT); await sleep(350);
    var aT = cardFor(rows[0]), bT = cardFor(rows[1]), uT = null;   // rows[1]: the card with the notes, rows[0] the short one beside it
    var ttT = aT ? q('.pnb-card-title', aT) : null, bgT = aT ? q('.pnb-card-big', aT) : null, lastT = aT ? aT.lastElementChild : null;
    if (aT && bT && ttT && bgT && lastT) uT = { packed: host().classList.contains('is-packed'), spans: !!aT.style.gridRowEnd, sameRow: aT.offsetTop === bT.offsetTop, h: [aT.offsetHeight, bT.offsetHeight],
      free: Math.round(aT.getBoundingClientRect().bottom - lastT.getBoundingClientRect().bottom), gap: Math.round(bgT.getBoundingClientRect().top - ttT.getBoundingClientRect().bottom) };
    R.info.topRows = { was: wasT, u: uT };
    // stretched to the taller card (same height, the spare room all under its last part), the title and the big value still together
    R.chk.topAligned = R.chk.topAligned === true && wasT && !!uT && !uT.packed && !uT.spans && uT.sameRow && uT.h[0] === uT.h[1] && uT.free > 60 && uT.gap < 16;
    if (wasT) flip(pkT); await sleep(350);
    C().closeConfig(); await sleep(100);
    if (P.get('shot')) {   // the picture: a card with its notes and the composer open
      if (P.get('theme')) { var t = (window.__THEMES || []).filter(function (x) { return x.id === P.get('theme'); })[0]; if (t) applyTheme(t); await sleep(200); }
      var ps = panelOf(cardFor(rows[1])); if (ps) { q('.journal-rownote-addbtn', ps).click(); await sleep(150); typeIn(inputOf(ps), 'Sent the revised budget.'); }
      cardFor(rows[1]).scrollIntoView({ block: 'center' }); await sleep(200);
    }
  };
  // (round I, cardsmenu) the table's own right-click menus: Show as cards, a list of the sizes, This row as a card
  S.ctmenu = async function () {
    await until(function () { return !!sw() && !sw().hidden && !on(); }, 8000);
    var tr = shownRows()[3], cell = td(tr, 'V_NAME');
    rclick(cell); await sleep(80);
    var top = acts(), has = !!menu() && top.indexOf('showCards') >= 0;
    // (crow, the user) This row as a card: the menu's own item, just before Show as cards
    R.chk.rowTop = has && top.indexOf('showCardRow') >= 0 && top.indexOf('showCardRow') === top.indexOf('showCards') - 1;
    R.info.top = top;
    var sub = await openSub('showCards');
    var sa = sub ? qa('.pnb-hm-item', sub).map(function (x) { return x.getAttribute('data-act'); }) : [];
    R.chk.flyout = has && same(sa.slice(0, 4), ['showCards-compact', 'showCards-standard', 'showCards-large', 'showCards-xl']) && sa.indexOf('showCardRow') < 0;
    // (round N, the user) the table shows: no size is ticked; Configure cards... closes the list
    R.chk.noneTicked = !!sub && qa('.pnb-hm-item', sub).every(function (x) { return x.getAttribute('aria-checked') !== 'true'; }) && sa[sa.length - 1] === 'showCardsConfig'
      && qa('.pnb-hm-item', sub).slice(-1)[0].getAttribute('aria-disabled') !== 'true';   // (round T) usable on a flat table (greyed only over a pivot)
    R.info.flyout = { has: has, sub: sa };
    var lg = sub ? q('.pnb-hm-item[data-act="showCards-large"]', sub) : null;
    if (lg) lg.click(); await until(function () { return on() && cards().length > 0; }, 4000); await sleep(100);
    R.chk.pickSize = on() && C().size() === 'large' && host().classList.contains('is-large') && !menu();
    await pickView('table');
    rclick(td(shownRows()[3], 'V_NAME')); await sleep(80);
    var rowIt = menu() ? q('.pnb-hm-item[data-act="showCardRow"]', menu()) : null;
    if (rowIt) rowIt.click(); await until(function () { return detOpen(); }, 4000); await sleep(150);
    // (crow) the row's window over the table: the cards never drawn
    R.chk.rowCard = !!rowIt && !on() && detOpen() && C().details().tr === tr && Array.prototype.some.call(tr.cells, function (c) { return text(c) === detTitle(); }) && !cards().length;
    R.info.rowCard = { it: !!rowIt, on: on(), open: detOpen(), same: C().details().tr === tr, title: detTitle(), want: tdText(tr, 'V_NAME') };
    C().closeDetails(); if (on()) await pickView('table');
    // a heading's menu: the sizes alone (no row there)
    rclick(fth('V_NAME')); await sleep(80);
    sub = await openSub('showCards');
    var ha = sub ? qa('.pnb-hm-item', sub).map(function (x) { return x.getAttribute('data-act'); }) : [];
    R.chk.headerFlyout = ha.filter(function (x) { return /^showCards-/.test(x); }).length === 4 && ha.indexOf('showCardRow') < 0 && acts().indexOf('showCardRow') < 0;
    if (menu()) keyOn(document.activeElement, 'Escape');
  };
  // (crow, 2026-11-02, the user) This row as a card opens the row's details window OVER THE TABLE: the table stays, the
  // window's count is of rows, Previous / Next and the arrows walk the table's rows and turn its pages, Escape gives the
  // table's cell back (the active cell), the menus inside lack the cards' own items, Print prints that card, notes show,
  // Quick actions' Open card details does it for the active cell, a filter that hides the row closes it, a sort keeps
  // it, and cards drawn under it make it the cards' window
  async function rowWin(tr, name) {
    rclick(td(tr, name || 'V_NAME')); await sleep(80);
    var it = menu() ? q('.pnb-hm-item[data-act="showCardRow"]', menu()) : null;
    if (it) it.click(); else if (menu()) keyOn(document.activeElement, 'Escape');
    await until(function () { return detOpen(); }, 3000); await sleep(150);
    return !!it && detOpen();
  }
  // (gbar, 2026-11-02) a chart's rows as a list (a Gantt's one-row bars): the row's details window over the table,
  // "1 of 3 bars", Next onto a row on ANOTHER page (its page turned, its cells filled), Next to the last, Next off at
  // the end, Previous back (the list kept through the page turns), Escape closes and focuses the chart (`back`)
  S.cgbar = async function () {
    await until(function () { return !!sw() && !sw().hidden && !on() && shownRows().length === 25; }, 8000);
    var rows = shownRows(), all = qa('#resultsTable > tbody > tr');
    var far = all.filter(function (tr) { return !tr.getClientRects().length && !tr.classList.contains('search-hidden'); })[10];
    var list = [rows[2], far, rows[7]];
    var back = document.createElement('button'); back.textContent = 'chart'; document.body.appendChild(back);
    var api = typeof C().openRows === 'function', tcol = (C().slots && C().slots() || {}).title || 'V_NAME';   // the card's title column
    var ok = api && !!far && C().openRows(list, 0, 'bars', back);
    await sleep(200);
    R.chk.opens = !!ok && detOpen() && C().details().tr === rows[2] && detTitle() === tdText(rows[2], tcol) && !on();
    R.chk.countBars = detPos() === '1 of 3 bars';
    R.info.pos = detPos();
    if (detOpen()) { q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(500); }
    R.chk.nextFar = detOpen() && C().details().tr === far && far.getClientRects().length > 0 && tdText(far, tcol) !== '' && detTitle() === tdText(far, tcol) && detPos() === '2 of 3 bars';
    R.info.far = { pos: detPos(), title: detTitle(), want: far ? tdText(far, tcol) : null, tcol: tcol, shown: far ? far.getClientRects().length : null };
    if (detOpen()) { q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(500); }
    R.chk.nextLast = detOpen() && C().details().tr === rows[7] && detPos() === '3 of 3 bars';
    R.chk.endStops = detOpen() && q('#pnbCardDetails .pnb-cdet-next').disabled === true;
    if (detOpen()) { keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'ArrowLeft'); await sleep(500); }
    R.chk.prevBack = detOpen() && C().details().tr === far && detPos() === '2 of 3 bars';
    if (detOpen()) { keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(250); }
    R.chk.escChart = !detOpen() && document.activeElement === back;
    back.remove();
    // (gfocus, the browser check: Escape gave the focus to BODY) a CANVAS as the chart: Escape focuses it - a canvas takes
    // the focus only with a tabindex, -1 (a script's focus, no tab stop)
    var cv = document.createElement('canvas'); document.body.appendChild(cv);
    var ok2 = C().openRows(list, 0, 'bars', cv); await sleep(200);
    if (detOpen()) { keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(250); }
    R.chk.escCanvas = !!ok2 && !detOpen() && document.activeElement === cv && cv.getAttribute('tabindex') === '-1';
    R.info.escCanvas = { open: detOpen(), focus: document.activeElement ? document.activeElement.tagName : null, tabindex: cv.getAttribute('tabindex') };
    cv.remove();
  };
  S.ctrow = async function () {
    await until(function () { return !!sw() && !sw().hidden && !on() && shownRows().length === 25; }, 8000);
    await journalOn();
    var rows = shownRows(), r3 = rows[3];
    var ok = await rowWin(r3);
    R.chk.opens = ok && !on() && C().details().tr === r3 && detTitle() === tdText(r3, 'V_NAME') && vis(q('#resultsTable')) && !cards().length && C().view() === 'table';
    R.chk.countRows = detPos() === '4 of 300 rows Page 1 of 12: 4 of 25 on this page';
    R.info.pos = detPos();
    R.chk.notesShown = !!q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(150);
    R.chk.nextRow = detOpen() && C().details().tr === rows[4] && detTitle() === tdText(rows[4], 'V_NAME') && !on();
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'ArrowLeft'); await sleep(150);
    R.chk.prevKey = detOpen() && C().details().tr === r3 && detTitle() === tdText(r3, 'V_NAME');
    // the menus inside: the cell's own items, none of the cards' (Card size, Configure cards..., Show as table)
    var mev = rclick(q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]')); await sleep(120);
    var ma = acts();
    R.chk.menuInside = mev.defaultPrevented && !!menu() && text(q('.pnb-hm-name', menu())) === thName('V_DATE') && td(r3, 'V_DATE').classList.contains('pnb-hm-cell')
      && ma.indexOf('cardSize') < 0 && ma.indexOf('cardsTable') < 0 && ma.indexOf('cardConfig') < 0 && detOpen();
    R.info.menuInside = ma;
    if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(100); }
    // Print: this card alone (the table's page is not what prints)
    var sp = stubPrint(); q('#pnbCardDetails .pnb-cdet-print').click(); await sleep(150); sp.restore();
    R.chk.printsCard = sp.calls === 1 && sp.pages === 1 && sp.first === tdText(r3, 'V_NAME') && !q('#pnbCardsPrint');
    R.info.print = { calls: sp.calls, pages: sp.pages, first: sp.first };
    // Escape: closed, the table's cell (V_NAME of the window's row) active and focused
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(200);
    var ac = window.Penumbra.cellSel.active();
    R.chk.escBack = ok && !detOpen() && !on() && ac === td(r3, 'V_NAME') && document.activeElement === ac;
    R.info.escBack = { open: detOpen(), active: ac ? text(ac) : null, focus: document.activeElement && (document.activeElement.tagName + ' ' + text(document.activeElement)).slice(0, 60) };
    // past the page: the last row's Next turns the table's page, the window shows its first row
    var r24 = rows[24];
    await rowWin(r24);
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(400);
    var p2 = shownRows();
    R.chk.pageTurns = detOpen() && !on() && p2[0] !== rows[0] && C().details().tr === p2[0] && detTitle() === tdText(p2[0], 'V_NAME') && /^26 of 300 rows Page 2 of 12/.test(detPos() || '');
    R.info.pageTurns = { open: detOpen(), pos: detPos(), first: p2[0] ? tdText(p2[0], 'V_NAME') : null, title: detTitle() };
    q('#pnbCardDetails .pnb-cdet-prev').click(); await sleep(400);
    R.chk.pageBack = detOpen() && C().details().tr === r24 && shownRows()[24] === r24;
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(150);
    // Quick actions' Open card details: the active cell's row
    var r5 = rows[5]; window.Penumbra.cellSel.activate(td(r5, 'V_ID')); await sleep(80);
    var can = !!C().canRow && C().canRow();
    C().openDetails(); await sleep(150);
    R.chk.paletteRow = can && detOpen() && !on() && C().details().tr === r5;
    // Next, then Escape: the cell of the row the window moved to, in the column it was opened from
    var pOpen = detOpen(); if (pOpen) q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(150);
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(150);
    R.chk.paletteBack = pOpen && !detOpen() && window.Penumbra.cellSel.active() === td(rows[6], 'V_ID');
    // every row on one page: a sort moves the row, the window follows it; a filter that hides it closes the window
    setSel('rowsPerPageSelector', 'all'); await until(function () { return shownRows().length === 300; }, 8000); await sleep(200);
    var a3 = shownRows()[3], n3 = tdText(a3, 'V_NAME');
    await rowWin(a3);
    var aOpen = detOpen();
    HMk().sort(fth('V_AMOUNT'), 'desc'); await sleep(600);
    R.chk.sortFollows = detOpen() && C().details().tr === a3 && detTitle() === n3 && shownRows().indexOf(a3) !== 3 && /^\d+ of 300 rows$/.test(detPos() || '');
    R.info.sort = { open: detOpen(), title: detTitle(), want: n3, at: shownRows().indexOf(a3), pos: detPos() };
    var other = shownRows().filter(function (tr) { return tdText(tr, 'V_NAME') !== n3; })[0];
    var fOpen = detOpen();
    await runSearch('V_NAME = //' + tdText(other, 'V_NAME') + '//'); await sleep(300);
    R.chk.filterCloses = aOpen && fOpen && !detOpen() && shownRows().length > 0 && shownRows().indexOf(a3) < 0;
    await runSearch(''); await until(function () { return shownRows().length === 300; }, 6000);
    // cards drawn under the window: the cards' window now, on the row's card
    await rowWin(shownRows()[2]);
    var wtr = C().details().tr;
    C().set('cards'); await until(function () { return on() && cards().length > 0; }, 4000); await sleep(200);
    var dc = cards()[C().details().at];
    R.chk.toCards = detOpen() && on() && C().details().tr === wtr && !!dc && parseInt(dc.getAttribute('data-row'), 10) === rowIdx(wtr) && /cards$/.test(detPos() || '');
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(150);
    R.chk.toCardsBack = !detOpen() && document.activeElement === dc;
    await pickView('table');
  };
  S.gtrow = async function () {
    await until(function () { return grpOn() && !on() && qa('#groupedResultsContainer .group-wrapper').length > 2; }, 10000); await sleep(200);
    function seen() { return qa('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.getClientRects().length > 0; }); }
    function gtd(tr) { var id = fth('V_NAME') ? fth('V_NAME').getAttribute('data-column') : null; return id ? tr.querySelector(':scope > td[data-column="' + id + '"]') : null; }
    // two groups open, the rest folded
    var hs = qa('#groupedResultsContainer .group-wrapper.group-leaf:not(.group-grand-total) > .group-header');
    for (var i = 0; i < 2 && i < hs.length; i++) { if (!hs[i].closest('.group-wrapper').querySelector(':scope > .group-content').getClientRects().length) hs[i].click(); await sleep(250); }
    for (var j = 2; j < hs.length; j++) { if (hs[j].closest('.group-wrapper').querySelector(':scope > .group-content').getClientRects().length) hs[j].click(); await sleep(150); }
    var vs = seen(), w0 = hs[0].closest('.group-wrapper'), in0 = vs.filter(function (tr) { return w0.contains(tr); }), last0 = in0[in0.length - 1], k = vs.indexOf(last0);
    var allLeaf = qa('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr').length;
    R.info.groups = { heads: hs.length, seen: vs.length, in0: in0.length, all: allLeaf };
    rclick(gtd(last0)); await sleep(80);
    var it = menu() ? q('.pnb-hm-item[data-act="showCardRow"]', menu()) : null;
    if (it) it.click(); await until(function () { return detOpen(); }, 3000); await sleep(150);
    R.chk.opensInGroup = !!it && detOpen() && !on() && C().details().tr === last0 && detTitle() === text(gtd(last0)) && detPos() === (k + 1) + ' of ' + vs.length + ' rows';
    R.chk.foldedSkipped = vs.length > 0 && vs.length < allLeaf && C().details().count === vs.length;
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(150);
    R.chk.nextCrossesGroup = detOpen() && C().details().tr === vs[k + 1] && !w0.contains(vs[k + 1]) && detTitle() === text(gtd(vs[k + 1]));
    R.info.pos = detPos(); R.info.k = k;
    C().closeDetails(); await sleep(150);
  };
  // (round J) filter links in a card and in the details window; links themed as the table's; the field highlight in
  // each theme's table-hover colour
  function colourOf(css) { var e = document.createElement('span'); e.style.color = css; document.body.appendChild(e); var c = getComputedStyle(e).color; e.parentNode.removeChild(e); return c; }
  function bgOfVar(name, fb) { var e = document.createElement('span'); e.style.backgroundColor = 'var(' + name + ', ' + fb + ')'; document.body.appendChild(e); var c = getComputedStyle(e).backgroundColor; e.parentNode.removeChild(e); return c; }
  function setThemeClass(t) {
    var b = document.body;
    b.className = b.className.replace(/\btheme-[\w-]+\b/g, '').replace(/\b(is-dark|registry-theme)\b/g, '').replace(/\s+/g, ' ').trim();
    b.removeAttribute('data-theme');
    if (t && t.id) applyTheme(t); else if (t) b.classList.add(t);
  }
  S.cflink = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var tr = shownRows()[2], name = tdText(tr, 'V_NAME'), q1 = 'V_NAME = //' + name + '//';
    function plant() { var c = td(tr, 'V_NAME'); c.innerHTML = '<a href="#" data-search="' + q1.replace(/"/g, '&quot;') + '">' + name + '</a>'; C().redraw(); }
    plant(); await sleep(100);
    var cl = q('dd[data-col="V_NAME"] a[data-search]', cardFor(tr));
    if (cl) cl.click();
    await until(function () { return window.jQuery('#tableSearch').val() === q1 && cards().length > 0 && cards().length < 200; }, 5000);
    R.chk.cardLink = !!cl && window.jQuery('#tableSearch').val() === q1 && cards().length > 0 && cards().length < 200 && !detOpen();
    R.info.cardLink = { link: !!cl, search: window.jQuery('#tableSearch').val(), cards: cards().length };
    await runSearch(''); await until(function () { return shownRows().length === 200 && cards().length === 200; }, 6000);
    plant(); await sleep(100);
    q('.pnb-card-title', cardFor(tr)).click(); await sleep(150);
    var dl = q('#pnbCardDetails dd[data-col="V_NAME"] a[data-search]');
    var wasOpen = detOpen();
    if (dl) dl.click();
    await until(function () { return window.jQuery('#tableSearch').val() === q1 && !detOpen() && cards().length < 200; }, 5000);
    R.chk.detailsLink = wasOpen && !!dl && window.jQuery('#tableSearch').val() === q1 && !detOpen() && cards().length > 0 && cards().length < 200;
    R.info.detailsLink = { open: wasOpen, link: !!dl, search: window.jQuery('#tableSearch').val(), det: detOpen() };
    await runSearch(''); await until(function () { return shownRows().length === 200 && cards().length === 200; }, 6000);
    // a link on a card's value takes the table's own link styling, theme by theme (no theme; Light Sepia; a registry theme)
    var reg = (window.__THEMES || []).filter(function (x) { return x.modern; })[0], looks = [], linkOk = true;
    [null, 'theme-light-sepia', reg].forEach(function (th) {
      setThemeClass(th);
      var tr0 = shownRows()[0], tl = td(tr0, 'V_LINK') ? td(tr0, 'V_LINK').querySelector('a') : null, ca = q('dd[data-col="V_LINK"] a', cardFor(tr0));
      var a = tl ? getComputedStyle(tl) : null, b = ca ? getComputedStyle(ca) : null;
      var ok = !!a && !!b && a.color === b.color && a.textDecorationLine === b.textDecorationLine && b.textDecorationLine === 'none';
      looks.push({ theme: th ? (th.id || th) : 'none', table: a ? [a.color, a.textDecorationLine] : null, card: b ? [b.color, b.textDecorationLine] : null });
      if (!ok) linkOk = false;
    });
    R.chk.linkThemed = linkOk && !!reg;
    R.info.links = looks;
    // the field a menu is open for, in the theme's table-hover colour (Light Sepia names its own; a registry theme sets --row-hover)
    var hv = [], hvOk = true;
    [[null, colourOf('#F0E68C')], ['theme-light-sepia', colourOf('#dcd5c9')], [reg, null]].forEach(function (pair) {
      setThemeClass(pair[0]);
      var want = pair[1] || bgOfVar('--row-hover', '#F0E68C');
      var dd = q('dd[data-col="V_DATE"]', cards()[1]); rclick(dd);
      var dt = dd ? dd.previousElementSibling : null, got = dt ? getComputedStyle(dt).backgroundColor : null;
      hv.push({ theme: pair[0] ? (pair[0].id || pair[0]) : 'none', want: want, got: got, menu: !!menu() });
      if (!menu() || got !== want) hvOk = false;
      if (menu()) keyOn(document.activeElement, 'Escape');
    });
    await sleep(60);
    R.chk.hoverThemed = hvOk;
    R.info.hover = hv;
    setThemeClass(null);
  };
  S.cnotedet = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    await journalOn();
    var rows = shownRows(), k1 = keyOfRow(rows[1]);
    seed(k1, null);
    await loadNotes();
    // the details window: the row's notes in full, written in place
    q('.pnb-card-title', cardFor(rows[1])).click(); await sleep(150);
    var dp = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    R.chk.inDetails = detOpen() && !!dp && items(dp).length === 2 && itemTexts(dp)[1] === LONG && !q('#pnbCardDetails .journal-notes-btn');
    // (cdel) the details window keeps a note's x (a delete is meant there)
    R.chk.delInDetails = !!dp && qa('.journal-rownote-del', dp).some(function (b) { return getComputedStyle(b).display !== 'none' && b.offsetWidth > 0; });
    if (dp) q('.journal-rownote-addbtn', dp).click(); await sleep(120);
    var din = inputOf(dp);
    R.chk.addInDetails = !!din && document.activeElement === din && !!din.closest('#pnbCardDetails') && !noteCardOpen();
    // Escape: the composer first, the window stays; again: the window closes
    if (din) { typeIn(din, 'From the window'); keyOn(din, 'Escape'); } await sleep(120);
    R.chk.escComposerFirst = !!din && !inputOf(dp) && detOpen();
    keyOn(document.activeElement, 'Escape'); await sleep(120);
    R.chk.escThenCloses = R.chk.escComposerFirst === true && !detOpen();   // (after the composer closed first: never vacuous)
    // post from the window: the note in the window's list and on the card behind it
    q('.pnb-card-title', cardFor(rows[1])).click(); await sleep(150);
    dp = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    if (dp) q('.journal-rownote-addbtn', dp).click(); await sleep(120);
    din = inputOf(dp);
    var kept = !!din && text(din) === 'From the window';
    if (din) q('.journal-rownote-post', dp).click();
    await until(function () { var d = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline'); return acted('add').length === 1 && items(d).length === 3 && items(panelOf(cardFor(rows[1]))).length === 3; }, 5000);
    var d2 = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    R.chk.postInDetails = kept && acted('add').length === 1 && itemTexts(d2)[2] === 'From the window' && itemTexts(panelOf(cardFor(rows[1])))[2] === 'From the window' && detOpen();
    R.info.det = { kept: kept, adds: acted('add').length, n: items(d2).length, card: items(panelOf(cardFor(rows[1]))).length };
    // (2026-12-23, fsweep) the window closed by its x over a note being written: no box stays open in the hidden window, the text is the row's draft
    async function winClose(t, sel, btn) {
      var w = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline'); if (w && q(btn, w)) q(btn, w).click(); await sleep(150);
      w = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline'); var f = w ? q(sel, w) : null; if (f) typeIn(f, t);
      return { w: w, f: f };
    }
    function winShut() { q('#pnbCardDetails .pnb-cdet-close').click(); return !detOpen() && !qa('#pnbCardDetails .journal-rownote-inline.is-composing').length; }
    async function inCard(sel, btn) { var p = panelOf(cardFor(rows[1])); if (p && q(btn, p)) q(btn, p).click(); await sleep(150); var f = panelOf(cardFor(rows[1])) ? q(sel, panelOf(cardFor(rows[1]))) : null; return f ? text(f) : null; }
    var W1 = await winClose('Not posted yet', '.journal-rownote-input', '.journal-rownote-addbtn'), shut1 = winShut(); await sleep(120);
    var back1 = await inCard('.journal-rownote-input', '.journal-rownote-addbtn');
    R.chk.closeKeepsNote = !!W1.f && shut1 && back1 === 'Not posted yet';
    if (inputOf(panelOf(cardFor(rows[1])))) { typeIn(inputOf(panelOf(cardFor(rows[1]))), ''); keyOn(inputOf(panelOf(cardFor(rows[1]))), 'Escape'); } await sleep(100);
    // ...and a note that fails after the window closed says so, and is the draft
    q('.pnb-card-title', cardFor(rows[1])).click(); await sleep(150); JS.failAdd = 400;
    var W2 = await winClose('Did not arrive', '.journal-rownote-input', '.journal-rownote-addbtn'); if (W2.w) q('.journal-rownote-post', W2.w).click(); await sleep(60); var shut2 = winShut(); await sleep(900);
    var says2 = text(document.getElementById('action_overlay')); JS.failAdd = 0; var back2 = await inCard('.journal-rownote-input', '.journal-rownote-addbtn');
    R.chk.closeSaysLost = !!W2.f && shut2 && /NOT SAVED/.test(says2) && back2 === 'Did not arrive';
    R.info.winClosed = { shut1: shut1, back1: back1, shut2: shut2, says2: says2, back2: back2 };
    if (inputOf(panelOf(cardFor(rows[1])))) { typeIn(inputOf(panelOf(cardFor(rows[1]))), ''); keyOn(inputOf(panelOf(cardFor(rows[1]))), 'Escape'); } await sleep(100);
    // ...an edit not saved yet stays in it as it is
    q('.pnb-card-title', cardFor(rows[1])).click(); await sleep(150);
    var eb = qa('#pnbCardDetails .pnb-cdet-notes .journal-rownote-edit-btn').pop(), w3, f3; if (eb) eb.click(); await sleep(150);
    f3 = inputOf(q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline')); if (f3) typeIn(f3, 'From the window, and more'); q('#pnbCardDetails .pnb-cdet-close').click(); await sleep(150);
    q('.pnb-card-title', cardFor(rows[1])).click(); await sleep(150); w3 = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    R.chk.closeKeepsEdit = !!f3 && !!w3 && w3.classList.contains('is-editing') && !!inputOf(w3) && text(inputOf(w3)) === 'From the window, and more';
    if (w3 && q('.journal-rownote-edit-cancel', w3)) q('.journal-rownote-edit-cancel', w3).click(); await sleep(80); if (inputOf(w3)) keyOn(inputOf(w3), 'Escape'); await sleep(80);
    C().closeDetails(); await sleep(80);
    // a note being written in a card's own box, and the table picked: the row's draft
    await inCard('.journal-rownote-input', '.journal-rownote-addbtn'); var f4 = inputOf(panelOf(cardFor(rows[1]))); if (f4) typeIn(f4, 'Written in the card');
    await pickView('table'); await pickView('cards'); await sleep(200);
    R.info.toTable = await inCard('.journal-rownote-input', '.journal-rownote-addbtn'); R.chk.tableKeepsNote = !!f4 && R.info.toTable === 'Written in the card';
    if (inputOf(panelOf(cardFor(rows[1])))) { typeIn(inputOf(panelOf(cardFor(rows[1]))), ''); keyOn(inputOf(panelOf(cardFor(rows[1]))), 'Escape'); } await sleep(100);
    C().closeDetails(); await sleep(80);
    // compact cards draw no notes: their menu's Add a note opens the details window's composer
    C().setSize('compact'); await sleep(150);
    var cc = cardFor(rows[2]), noNotes = qa('#pnbCardsHost .journal-rownote-inline').length === 0;
    rclick(q('.pnb-card-title', cc)); await sleep(100);
    var an = menu() ? q('.pnb-hm-item[data-act="addNote"]', menu()) : null;
    if (an) an.click(); await sleep(200);
    var dp3 = q('#pnbCardDetails .pnb-cdet-notes .journal-rownote-inline');
    R.chk.compactViaDetails = noNotes && !!an && detOpen() && !!inputOf(dp3) && document.activeElement === inputOf(dp3) && !noteCardOpen();
    R.info.compact = { noNotes: noNotes, an: !!an, acts: acts(), open: detOpen() };
    C().closeDetails(); C().setSize('standard'); await sleep(80);
  };

  // ---- (round K) the card's words; Find and the search's marks on the cards; the Bar list ------------------------
  function hl(name) { var h = (window.CSS && CSS.highlights) ? CSS.highlights.get(name) : null; return h ? Array.from(h) : []; }
  function rangeEl(r) { var n = r.startContainer; return n.nodeType === 1 ? n : n.parentElement; }
  function inCards(r) { var e = rangeEl(r); return !!(e && e.isConnected && e.closest('#pnbCardsHost, #pnbCardDetails')); }
  function rangeText(r) { var d = r.startContainer.data || ''; return d.slice(r.startOffset, r.endOffset); }
  function FD() { return window.Penumbra && window.Penumbra.find; }
  async function findSettle() { await until(function () { var s = FD()._state(); return !s.scanning && !s.typing; }, 20000); await sleep(200); }
  function findInp() { return q('#pnbFindBar .pnb-find-input'); }
  async function findStep(shift) { var i = findInp(); i.focus(); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: !!shift, bubbles: true, cancelable: true })); await sleep(60); await findSettle(); }
  async function findType(s) { var i = findInp(); i.focus(); i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(20); await findSettle(); }
  function foundLines(kind) { return qa('#pnbCardsHost .pnb-card-found.is-' + kind); }
  function outlined() { return qa('#pnbCardsHost .pnb-card.is-find-cur'); }
  // on screen: inside the window and inside every box around it that scrolls (the find suite's)
  function inViewAny(el) {
    var r = el.getBoundingClientRect();
    if (!(r.width || r.height) || r.top < 0 || r.bottom > innerHeight) return false;
    for (var n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (/(auto|scroll|hidden)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) { var b = n.getBoundingClientRect(); if (r.top < b.top - 1 || r.bottom > b.bottom + 1) return false; }
    }
    return true;
  }
  function trOfId(v) { return qa('#resultsTable > tbody > tr').filter(function (t) { return tdText(t, 'V_ID') === v; })[0] || null; }
  function cardOfId(v) { var tr = trOfId(v); return tr ? q('#pnbCardsHost .pnb-card[data-row="' + rowIdx(tr) + '"]') : null; }
  function sepTidy(m) { var s = qa('.pnb-hm-item, .pnb-hm-sep', m).map(function (e) { return e.classList.contains('pnb-hm-sep') ? '-' : 'i'; }).join(''); return s.length > 0 && s.indexOf('--') < 0 && s[0] !== '-' && s[s.length - 1] !== '-'; }
  var SORTS = ['sortAsc', 'sortDesc', 'thenAsc', 'thenDesc', 'sortClear'];
  S.ckword = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    var copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { copied = t; return Promise.resolve(); } } }); } catch (e) { }
    // the card's empty area: Copy -> This entire card; run, it copies the card and says so
    rclickWhite(cards()[0]); await sleep(100);   // (cfix) the card's padding, not a label
    var it = menu() ? q('.pnb-hm-item[data-act="copyRow"]', menu()) : null, inSub = false;
    if (!it) { var cps = await openSub('copyMenu'); it = cps ? q('.pnb-hm-item[data-act="copyRow"]', cps) : null; inSub = !!it; }
    var lab = it ? (text(q('.pnb-hm-label', it)) || text(it)) : null;
    R.info.copy = { label: lab, inSub: inSub, acts: acts() };
    R.chk.copyCardLabel = lab === (inSub ? 'This entire card' : 'Copy this card');
    if (it) it.click();
    var toasted = await until(function () { return /Copied the card \(\d+ fields\)\./.test(document.body.innerText || ''); }, 3000);
    R.info.toast = (document.body.innerText.match(/Copied the [a-z]+ \(\d+ [a-z]+\)\./) || [null])[0];
    R.chk.copyCardToast = toasted && !!copied && copied.split('\n').length >= 6;
    // (round M) the clipboard refusing it: the card's words too
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function () { return Promise.reject(new Error('denied')); } } }); } catch (e) { }
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(60);
    rclickWhite(cards()[1]); await sleep(100);   // (cfix) the card's padding, not a label
    var cps2 = await openSub('copyMenu'), it2 = cps2 ? q('.pnb-hm-item[data-act="copyRow"]', cps2) : null; if (it2) it2.click();
    var failed = await until(function () { return /The card could not be copied\./.test(document.body.innerText || ''); }, 3000);
    R.chk.copyFailCard = !!it2 && failed && !/The row could not be copied\./.test(document.body.innerText || '');
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(60);
    // a value's Field stats: over the cards
    rclick(q('.pnb-card-pill[data-col="V_STATUS"]', cards()[0])); await sleep(100);
    var ss = await openSub('stats'), hs = ss ? heads(ss) : [];
    R.info.statsHeads = hs;
    R.chk.statsOverCards = hs[0] === 'Over the 300 cards';   // (every row the filter keeps, as the table's)
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // the details window: a value's menu without Sort / Then sort / Clear sort, tidy; a card's own menu keeps them
    q('.pnb-card-fields dt', cards()[2]).click(); await sleep(200);
    rclick(q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]')); await sleep(100);
    var da = acts(); R.info.detActs = da;
    R.chk.detNoSort = !!menu() && SORTS.every(function (x) { return da.indexOf(x) < 0; }) && da.indexOf('cardsTable') < 0 && da.indexOf('cardConfig') >= 0 && da.indexOf('stats') >= 0;   // (menufix2 I1)
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // a number field's menu: its sorts sit between two separators (no Filter by value, no stats after them)
    rclick(q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_AMOUNT"]')); await sleep(100);
    var na = acts(), seq = menu() ? qa('.pnb-hm-item, .pnb-hm-sep', menu()).map(function (e) { return e.classList.contains('pnb-hm-sep') ? '-' : e.getAttribute('data-act'); }) : [];
    R.info.detNum = seq;
    R.chk.detNoDoubleSep = R.chk.detNoSort === true && !!menu() && SORTS.every(function (x) { return na.indexOf(x) < 0; }) && sepTidy(menu());
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    C().closeDetails(); await sleep(100);
    rclick(q('.pnb-card-fields dd[data-col="V_DATE"]', cards()[2])); await sleep(100);
    R.chk.cardKeepsSort = !!menu() && acts().indexOf('sortAsc') >= 0;
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // the table's own stats: the rows the filter keeps, as they were
    await pickView('table');
    rclick(td(shownRows()[0], 'V_STATUS')); await sleep(100);
    ss = await openSub('stats'); hs = ss ? heads(ss) : [];
    R.info.tableHeads = hs;
    R.chk.tableStatsRows = hs[0] === 'Over the 300 rows the filter keeps';
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
  };
  S.cfind = async function () {
    await until(function () { return on() && cards().length === 200 && !!FD(); }, 8000);
    var nId = thName('V_ID'), nSt = thName('V_STATUS');
    // the search box: its marks on the cards' own text (the title), none on the hidden table
    await runSearch('Kilo'); await until(function () { return hl('pnb-filter').some(inCards); }, 4000);
    var fr = hl('pnb-filter');
    R.info.filter = { n: fr.length, inCards: fr.filter(inCards).length, sample: fr.slice(0, 3).map(rangeText), cards: cards().length };
    R.chk.filterOnCards = fr.length > 0 && fr.every(inCards) && fr.some(function (r) { return !!rangeEl(r).closest('.pnb-card-title'); }) && fr.every(function (r) { return /^kilo$/i.test(rangeText(r)); });
    // a scoped term in a field the card does not show: each card says so; a click opens the details, marked there
    await runSearch('V_STATUS = Closed'); await until(function () { return foundLines('filter').length > 0 && foundLines('filter').length === cards().length; }, 4000);
    var fl = foundLines('filter'), cs = cards();
    R.info.lines = { n: fl.length, cards: cs.length, text: fl[0] ? text(fl[0]) : null, prev: fl[0] && fl[0].previousElementSibling ? fl[0].previousElementSibling.className : null };
    R.chk.filterBuriedNamed = cs.length > 0 && cs.length < 200 && fl.length === cs.length && fl.every(function (b) { return text(b) === 'Also matches in: ' + nSt; })
      && !!fl[0].previousElementSibling && fl[0].previousElementSibling.classList.contains('pnb-card-top');
    var b1 = q('.pnb-card-found', cs[1]); if (b1) b1.click(); await sleep(300);
    var dd = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_STATUS"]');
    R.chk.foundOpensDetails = !!b1 && detOpen() && C().details().at === 1 && !!dd && hl('pnb-filter').some(function (r) { return dd.contains(rangeEl(r)); });
    R.info.det = { open: detOpen(), at: C().details().at, dd: !!dd, lineOnOpen: !!q('.pnb-card-found.is-filter', cards()[1]) };
    C().closeDetails(); await sleep(300);
    R.chk.lineBackAfterClose = R.chk.foundOpensDetails === true && !!q('.pnb-card-found.is-filter', cards()[1]);
    await runSearch(''); await until(function () { return cards().length === 200; }, 6000); await sleep(300);
    R.chk.filterCleared = R.chk.filterBuriedNamed === true && foundLines('filter').length === 0 && hl('pnb-filter').length === 0;
    // Find: its matches on the cards, the current one's card outlined
    window.scrollTo(0, 0); await sleep(100);
    FD().open('Kilo'); await findSettle(); await findStep(false);
    var fh = hl('pnb-find'), fc = hl('pnb-find-cur'), out = outlined();
    R.info.find = { n: fh.length, cur: fc.length, st: FD()._state(), outlined: out.length };
    R.chk.findOnCards = fh.length + fc.length > 0 && fh.concat(fc).every(inCards) && fh.concat(fc).every(function (r) { return /^kilo$/i.test(rangeText(r)); });
    R.chk.findCurOutlined = out.length === 1 && fc.length > 0 && fc.every(function (r) { return out[0].contains(rangeEl(r)); }) && getComputedStyle(out[0]).outlineStyle === 'solid';
    // ...and in the details window of the card it shows
    if (out[0]) q('.pnb-card-title', out[0]).click(); await sleep(300);
    var dw = q('#pnbCardDetails');
    R.chk.findInDetails = detOpen() && hl('pnb-find').concat(hl('pnb-find-cur')).some(function (r) { return dw.contains(rangeEl(r)) && r.startContainer.isConnected; });
    // (the sweep) the bar over the window: what is drawn at its box's middle is the bar
    var fb = q('#pnbFindBar'), fbr = fb ? fb.getBoundingClientRect() : null, atb = fbr ? document.elementFromPoint(fbr.left + 20, fbr.top + fbr.height / 2) : null;
    R.info.barOver = { z: fb ? getComputedStyle(fb).zIndex : null, at: atb ? (atb.id || atb.className) : null };
    R.chk.barOverDetails = detOpen() && !!fb && !!atb && fb.contains(atb);
    // an Escape typed in Find's box closes Find, not the window under it
    var fi = findInp(); fi.focus(); fi.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(250);
    R.info.findEsc = { findOpen: FD().isOpen(), det: detOpen() };
    R.chk.findEscKeepsDetails = !FD().isOpen() && detOpen();
    FD().open('Kilo'); await findSettle();
    C().closeDetails(); await sleep(200);
    // a match the card does not show, far down the page: named on its card (the current one's line), the card brought on screen
    window.scrollTo(0, 0); await sleep(150);
    var c190 = cardOfId('ID-1190'), before = c190 ? inViewAny(c190) : null;
    await findType('ID-1190'); await sleep(300);   // (one match: reading the term makes it current - no Enter)
    out = outlined(); var ln = foundLines('find');
    R.info.buried = { st: FD()._state(), out: out.length, lines: ln.map(text), before: before, same: out[0] === c190, y: out[0] ? Math.round(out[0].getBoundingClientRect().top) : null };
    R.chk.findBuriedNamed = ln.length === 1 && text(ln[0]) === 'Found in: ' + nId && ln[0].classList.contains('is-cur') && out.length === 1 && out[0].contains(ln[0]) && out[0] === c190;
    R.chk.findScrolled = before === false && out.length === 1 && inViewAny(out[0]);
    // one on the next page: the page turns, its card outlined and on screen
    await findType('ID-1250');   // (one match, on the next page: the read itself turns the page - before the cards are drawn)
    await until(function () { return outlined().length === 1 && cards().length === 100; }, 6000); await sleep(300);
    out = outlined();
    R.info.page = { sy: Math.round(window.scrollY), top: out[0] ? Math.round(out[0].getBoundingClientRect().top) : null, cards: cards().length, out: out.length, same: out[0] === cardOfId('ID-1250'), view: out[0] ? inViewAny(out[0]) : null, line: out[0] ? text(q('.pnb-card-found.is-find', out[0])) : null };
    R.chk.findPageTurn = cards().length === 100 && out.length === 1 && out[0] === cardOfId('ID-1250') && inViewAny(out[0]) && text(q('.pnb-card-found.is-find', out[0])) === 'Found in: ' + nId;
    FD().close(); await sleep(250);
    R.chk.findCloseClears = R.chk.findBuriedNamed === true && foundLines('find').length === 0 && outlined().length === 0 && hl('pnb-find').length === 0 && hl('pnb-find-cur').length === 0;
    // the table: Find paints its cells, as before
    await pickView('table');
    FD().open('Kilo'); await findSettle(); await findStep(false);
    var th = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.chk.tableFindUnchanged = th.length > 0 && th.every(function (r) { return !!rangeEl(r).closest('#resultsTable'); }) && !!q('#resultsTable td.pnb-find-cur');
    FD().close(); await sleep(100);
  };
  S.gfind = async function () {
    await until(function () { return on() && grps().length > 1 && cards().length > 0 && !!FD(); }, 10000);
    // a group's name: on the cards' own band
    FD().open('North'); await findSettle(); await findStep(false);
    var all = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.info.band = { n: all.length, st: FD()._state(), where: all.slice(0, 4).map(function (r) { return rangeEl(r).className + '|' + rangeText(r); }) };
    R.chk.bandMarked = all.length > 0 && all.every(inCards) && all.some(function (r) { return !!rangeEl(r).closest('.group-header .group-name'); });   // (cband) the band's own name
    // a value: on its card
    await findType('Kilo'); await findStep(false);
    all = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.info.cell = { n: all.length, st: FD()._state(), out: outlined().length };
    R.chk.cellMarked = all.length > 0 && all.every(inCards) && all.some(function (r) { return !!rangeEl(r).closest('.pnb-card'); }) && outlined().length === 1;
    FD().close(); await sleep(150);
    // a match in a folded band: Find opens the group, the cards draw it (the fold watcher's timer), then its card on screen
    var gl = grps()[grps().length - 1], gc = gl ? q('.pnb-card', gl) : null, gid = gc ? text(q('.pnb-card-title', gc)) : null;
    if (gl) q(':scope > .group-header', gl).click();
    await until(function () { return shut(grps()[grps().length - 1]); }, 4000); await sleep(200);
    var folded = shut(grps()[grps().length - 1]) && !q('.pnb-card', grps()[grps().length - 1]);
    window.scrollTo(0, 0); await sleep(150);
    FD().open(gid); await findSettle();   // (one match: the read goes to it, opening the group before the cards draw it)
    await until(function () { return outlined().length === 1 && inViewAny(outlined()[0]); }, 5000); await sleep(200);
    var fo = outlined();
    R.info.fold = { sy: Math.round(window.scrollY), id: gid, folded: folded, out: fo.length, title: fo[0] ? text(q('.pnb-card-title', fo[0])) : null, view: fo[0] ? inViewAny(fo[0]) : null, st: FD()._state() };
    R.chk.foldedRevealed = !!gid && folded && fo.length === 1 && text(q('.pnb-card-title', fo[0])) === gid && inViewAny(fo[0]) && !shut(grps()[grps().length - 1]);
    FD().close(); await sleep(150);
    // the search box's marks
    await runSearch('Kilo'); await until(function () { return hl('pnb-filter').some(inCards); }, 5000); await sleep(200);
    var fr = hl('pnb-filter');
    R.info.filter = { n: fr.length, inCards: fr.filter(inCards).length };
    // (cband) the bands' tables sit in the host now, out of sight: a mark there is in the host but on no card
    function onCard(r) { return !!rangeEl(r).closest('.pnb-card'); }
    function onTable(r) { return !!rangeEl(r).closest('#groupedResultsContainer .group-content > table'); }
    R.info.filterAt = { onCards: fr.filter(onCard).length, onTables: fr.filter(onTable).length };
    R.chk.filterMarked = fr.length > 0 && fr.every(inCards) && fr.some(onCard) && !fr.some(onTable);
    await runSearch('');
  };
  S.cbarpick = async function () {
    await until(function () { return window.Penumbra.cardsHost && window.Penumbra.cardsHost.loaded(); }, 8000);
    // (round N) the lists are Configure cards'; on live (the control) View Options' card's
    var W = !!C().openConfig;
    if (W) { C().openConfig(); await until(cfgShown, 3000); } else { C().populate(); } await sleep(100);
    function id(sl) { return '#' + (W ? 'pnbCcfg' + (sl === 'Title' ? 'Title1' : sl) : 'pnbCard' + sl); }
    function o(v) { return q(id('Bar') + ' option[value="' + v + '"]'); }
    R.info.bar = qa(id('Bar') + ' option').map(function (x) { return x.value + (x.disabled ? '-' : '+'); });
    R.chk.textOff = ['V_NAME', 'V_ID', 'H_TEXT', 'H_GROUP', 'H_GROUP2', 'H_FLAG', 'H_CODE', 'H_JSON'].every(function (v) { return !!o(v) && o(v).disabled; });
    R.chk.numberOn = ['V_AMOUNT', 'H_NUM', 'H_AMT', 'H_MONEY'].every(function (v) { return !!o(v) && !o(v).disabled; });
    R.chk.pickedKept = q(id('Bar')).value === 'V_STATUS' && !!o('V_STATUS') && !o('V_STATUS').disabled;
    R.chk.otherSlotsOpen = qa(id('Title') + ' option').length > 5 && !q(id('Title') + ' option:disabled') && !q(id('Pill') + ' option:disabled') && !q(id('Big') + ' option:disabled') && !q(id('Sub1') + ' option:disabled');
    R.chk.noneOpen = !!o('') && !o('').disabled;
  };

  // ---- (round L) the Sort list; blank fields; Find on pivot tiles; Settings > Cards ------------------------------
  function HMk() { return window.Penumbra.headerMenu; }
  function sortSel() { return q('#pnbCardsSort'); }
  function sortArrow() { return q('#pnbCardsSortDir'); }
  function sortKey0() { var k = HMk().sortKeys(); return k.length ? String(k[0]).toUpperCase() : null; }
  function sortDir0() { var k = HMk().sortKeys(); return k.length ? HMk().sortDir(k[0]) : null; }
  function setSort(v) { var s = sortSel(); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }
  function cmpBase(a, b) { return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true }); }
  function ordered(list, dir) { for (var i = 1; i < list.length; i++) { var c = cmpBase(list[i - 1], list[i]); if (dir === 'asc' ? c > 0 : c < 0) return false; } return list.length > 1; }
  function cardTexts(col, root) { return qa('.pnb-card [data-col="' + col + '"]', root || host()).map(text); }
  async function settled() { await sleep(250); await until(function () { return same(cardRows(), shownRows().map(rowIdx)); }, 6000); await sleep(150); }
  S.csort = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    var opts = sortSel() ? qa('option', sortSel()).map(function (o) { return [o.value, o.textContent]; }) : [];
    R.info.opts = opts.slice(0, 9);
    R.chk.listShown = vis(sortSel()) && opts.length === 7 && opts[0][0] === '' && opts[0][1] === 'None' && opts.some(function (o) { return o[0] === 'V_NAME' && o[1] === thName('V_NAME'); })
      && !vis(sortArrow());   // (csortlbl) None, then the bare names (were Sort: none, Sort: <name>)
    // (csortlbl) labelled Sort by as the size list is Card size: the label names the list (no aria-label over it), the two
    // lists start at one edge, no option says Sort: any more
    var lb = q('#sbCardsSortRow > label[for="pnbCardsSort"]'), zr = q('#pnbCardsSize').getBoundingClientRect(), sr = sortSel().getBoundingClientRect();
    R.info.label = { text: text(lb), lefts: [Math.round(zr.left), Math.round(sr.left)], aria: sortSel().getAttribute('aria-label'), labels: sortSel().labels ? sortSel().labels.length : -1 };
    R.chk.labelled = !!lb && vis(lb) && text(lb) === 'Sort by' && !sortSel().hasAttribute('aria-label') && !!sortSel().labels && sortSel().labels.length === 1 && sortSel().labels[0] === lb
      && zr.width > 0 && Math.abs(zr.left - sr.left) <= 1 && !opts.some(function (o) { return /^Sort:/.test(o[1]); });
    // (round M) in the size list's own small style
    var zs = getComputedStyle(q('#pnbCardsSize')), so = getComputedStyle(sortSel()), hz = q('#pnbCardsSize').getBoundingClientRect().height, hs = sortSel().getBoundingClientRect().height;
    R.info.sized = { size: [zs.fontSize, Math.round(hz)], sort: [so.fontSize, Math.round(hs)] };
    R.chk.sortSized = zs.fontSize === so.fontSize && Math.abs(hz - hs) <= 2;
    setSort('V_NAME'); await settled();
    var nm = shownRows().map(function (tr) { return tdText(tr, 'V_NAME'); });
    R.info.pick = { key: sortKey0(), dir: sortDir0(), first: nm.slice(0, 3), sel: sortSel().value };
    R.chk.pickSorts = sortKey0() === 'V_NAME' && sortDir0() === 'asc' && same(cardRows(), shownRows().map(rowIdx)) && ordered(nm, 'asc') && sortSel().value === 'V_NAME';
    R.chk.arrowShown = vis(sortArrow()) && text(sortArrow()) === '↑';
    sortArrow().click(); await settled();
    nm = shownRows().map(function (tr) { return tdText(tr, 'V_NAME'); });
    R.chk.flip = sortKey0() === 'V_NAME' && sortDir0() === 'desc' && ordered(nm, 'desc') && text(sortArrow()) === '↓' && same(cardRows(), shownRows().map(rowIdx));
    // a sort made from the heading's menu (the engine's path): the list shows it
    HMk().sort(fth('V_AMOUNT'), 'desc'); await settled();
    R.info.back = { sel: sortSel().value, arrow: text(sortArrow()), key: sortKey0() };
    R.chk.readsBack = sortSel().value === 'V_AMOUNT' && text(sortArrow()) === '↓';
    setSort(''); await settled();
    R.chk.noneClears = HMk().sortKeys().length === 0 && sortSel().value === '' && !vis(sortArrow());
    await pickView('table');
    R.chk.tableHides = !vis(sortSel()) && !vis(sortArrow());
  };
  S.gsort = async function () {
    await until(function () { return on() && grps().length > 1 && cards().length > 0; }, 10000);
    setSort('V_NAME'); await sleep(600);
    await until(function () { return grps().every(function (g) { return ordered(cardTexts('V_NAME', g), 'asc') || qa('.pnb-card', g).length < 2; }); }, 6000);
    var per = grps().map(function (g) { var t = cardTexts('V_NAME', g); return [t.length, ordered(t, 'asc') || t.length < 2]; });
    R.info.per = per;
    R.chk.bandsSorted = sortKey0() === 'V_NAME' && per.length > 1 && per.every(function (x) { return x[1]; }) && per.filter(function (x) { return x[0] > 2; }).length > 1;
    // a card menu's Sort descending (the engine's item): every band follows too
    rclick(q('.pnb-card-fields dd[data-col="V_NAME"]', cards()[0])); await sleep(150);
    var sd = menu() ? q('.pnb-hm-item[data-act="sortDesc"]', menu()) : null; if (sd) sd.click();
    await until(function () { return grps().every(function (g) { return ordered(cardTexts('V_NAME', g), 'desc') || qa('.pnb-card', g).length < 2; }); }, 6000);
    var per2 = grps().map(function (g) { var t = cardTexts('V_NAME', g); return ordered(t, 'desc') || t.length < 2; });
    R.info.per2 = per2;
    R.chk.menuSortFollows = !!sd && sortDir0() === 'desc' && per2.every(Boolean) && q('#pnbCardsSort').value === 'V_NAME' && text(q('#pnbCardsSortDir')) === '\u2193';
  };
  S.cempty = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    var rows = shownRows(), off = 0, on2 = 0, bad = [], dates = 0;
    cards().forEach(function (c, i) {
      var tr = rows[i], v = tr ? tdText(tr, 'H_NULL') : null, dd = q('.pnb-card-fields dd[data-col="H_NULL"]', c);
      if (v) { if (dd) on2++; else bad.push(['missing', i]); } else { if (!dd) off++; else bad.push(['blank shown', i]); }
      if (q('.pnb-card-fields dd[data-col="V_DATE"]', c)) dates++;
    });
    R.info.empty = { off: off, on: on2, bad: bad.slice(0, 4), dates: dates };
    R.chk.blankOff = off > 20 && bad.filter(function (b) { return b[0] === 'blank shown'; }).length === 0;
    R.chk.filledOn = on2 > 20 && bad.filter(function (b) { return b[0] === 'missing'; }).length === 0;
    R.chk.otherKept = dates === 200;
  };
  S.pfind = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true && !!FD(); }, 10000);
    // a leaf tile with a plain title ("[Blank]" is search syntax in the filter box)
    var leaf = cards().filter(function (c) { return !c.classList.contains('is-total') && /^[A-Za-z][A-Za-z0-9 ]*$/.test(text(q('.pnb-card-title', c)) || ''); })[0], term = leaf ? text(q('.pnb-card-title', leaf)) : '';
    // a row label: on its tile's title
    FD().open(term); await findSettle();
    var all = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.info.label = { term: term, n: all.length, st: FD()._state(), where: all.slice(0, 3).map(function (r) { return rangeEl(r).className + '|' + rangeText(r); }) };
    R.chk.labelMarked = !!term && all.length > 0 && all.every(inCards) && all.some(function (r) { return !!rangeEl(r).closest('.pnb-card-pv .pnb-card-title'); });
    // a value: on its tile, the tile outlined
    var dd = leaf ? q('.pnb-card-pvfields dd[data-pvc]', leaf) : null, v = dd ? text(dd) : '';
    await findType(v);
    all = hl('pnb-find').concat(hl('pnb-find-cur'));
    R.info.value = { v: v, n: all.length, st: FD()._state(), out: outlined().length };
    R.chk.valueMarked = !!v && all.length > 0 && all.every(inCards) && all.some(function (r) { return !!rangeEl(r).closest('.pnb-card-pv [data-pvc]'); }) && outlined().length === 1;
    // Compact: the tile shows the title and the big number - a value it does not show is named on it
    C().setSize('compact'); await until(function () { return host().classList.contains('is-compact'); }, 4000); await sleep(400);
    await findType(v); await sleep(300);
    var ln = foundLines('find');
    R.info.compact = { lines: ln.slice(0, 3).map(text), n: ln.length };
    R.chk.compactNamed = ln.length > 0 && ln.every(function (b) { return /^Found in: \S/.test(text(b)) && !/#\d|@label/.test(text(b)); });
    FD().close(); C().setSize('standard'); await sleep(300);
    // the search box's marks on the tiles' labels
    await runSearch(term); await until(function () { return hl('pnb-filter').some(inCards); }, 5000); await sleep(200);
    var fr = hl('pnb-filter');
    R.info.filter = { n: fr.length, inCards: fr.filter(inCards).length };
    R.chk.filterOnTiles = fr.length > 0 && fr.every(inCards) && fr.some(function (r) { return !!rangeEl(r).closest('.pnb-card-pv .pnb-card-title'); });
    await runSearch('');
    R.chk.sortShown = vis(sortSel()) && qa('option', sortSel()).some(function (o) { return o.value === 'f0'; });   // (round U) the pivot's headings (was: hidden on tiles)
  };
  // ---- (round U) pivot tiles sort (pfsort: H_GROUP down, V_STATUS across, Amt) --------------------------------------
  function pvTiles() { return cards().filter(function (c) { return !c.classList.contains('is-total'); }); }
  function tileTitles() { return pvTiles().map(function (c) { return text(q('.pnb-card-title', c)); }); }
  function pvLabels() { return pvShownRows().filter(function (tr) { return tr.hasAttribute('data-pivot-row'); }).map(function (tr) { var l = qa('td[data-row-field]', tr).map(pvCellText).filter(Boolean); return l[l.length - 1] || '(blank)'; }); }
  function tilesFollow() { var a = tileTitles(); return a.length > 3 && same(a, pvLabels()); }
  function nums(list) { return list.map(function (s) { return parseFloat(String(s == null ? '' : s).replace(/[^0-9.\-]/g, '')); }).filter(function (n) { return !isNaN(n); }); }
  function mono(list, dir) { for (var i = 1; i < list.length; i++) if (dir === 'asc' ? list[i] < list[i - 1] : list[i] > list[i - 1]) return false; return list.length > 3; }
  function tileBigs() { return nums(pvTiles().map(function (c) { return text(q('.pnb-card-bigval', c)); })); }
  function tileVals(label) { return nums(pvTiles().map(function (c) { var d = qa('.pnb-card-pvfields dt', c).filter(function (x) { return text(x) === label; })[0]; return d ? text(d.nextElementSibling) : null; })); }
  function pvTh(label) { return qa('#pivotResultTable thead th').filter(function (th) { return !th.hasAttribute('colspan') && pvCellText(th) === label; })[0] || null; }
  function ariaOf(th) { return th ? th.getAttribute('aria-sort') : null; }
  function anySorted() { return qa('#pivotResultTable thead th').some(function (th) { return /^(a|de)scending$/.test(th.getAttribute('aria-sort') || ''); }); }
  function canSortNow() { return !!(C().canSort && C().canSort()); }   // (live has none: the control runs through)
  async function pvSettle(fn) { await sleep(200); await until(function () { return fn() && tilesFollow(); }, 6000); await sleep(150); }
  S.pfsort = async function () {
    await until(function () { return on() && cards().length > 3 && C().state() && C().state().pivot === true; }, 10000); await sleep(300);
    R.chk.apiShowAs = typeof C().showAs === 'function' && typeof C().configWhyNot === 'function';   // (round U) round T's comment had eaten showAs
    var ps = C().pvSorts ? C().pvSorts() : { list: [] }, opts = sortSel() ? qa('option', sortSel()).map(function (o) { return [o.value, o.textContent]; }) : [];
    var fld = ps.list.filter(function (e) { return e.kind === 'field'; }), val = ps.list.filter(function (e) { return e.kind === 'value'; }), tot = ps.list.filter(function (e) { return e.kind === 'total'; });
    var start = tileTitles(), leaf = pvTiles()[0], dts = leaf ? qa('.pnb-card-pvfields dt', leaf).map(text) : [];
    R.info.opts = opts.slice(0, 10); R.info.dts = dts;
    R.chk.listShown = vis(sortSel()) && !q('#sbCardsSortRow').hidden && opts.length === ps.list.length + 1 && opts[0][0] === '' && opts[0][1] === 'None' && !vis(sortArrow())
      && fld.length === 1 && fld[0].key === 'f0' && !!pvTh(fld[0].label) && pvTh(fld[0].label).hasAttribute('data-row-field') && val.length >= 2 && tot.length === 1 && tot[0].label === 'Total'
      && opts.every(function (o, i) { return i === 0 || o[1] === ps.list[i - 1].label; }) && dts.length > 0 && dts.every(function (x) { return val.some(function (e) { return e.label === x; }); })
      && canSortNow() === true && same(start, pvLabels());
    // the Total: the pivot sorted by its Total heading, the tiles in its rows' order, the big numbers smallest first
    setSort('v:Total'); await pvSettle(function () { return ariaOf(q('#pivotResultTable thead th.pivot-grand-total')) === 'ascending'; });
    var b1 = tileBigs();
    R.info.pick = { bigs: b1.slice(0, 6), sel: sortSel().value, now: C().pvSorts ? C().pvSorts().now : null };
    R.chk.pickSorts = ariaOf(q('#pivotResultTable thead th.pivot-grand-total')) === 'ascending' && mono(b1, 'asc') && tilesFollow() && sortSel().value === 'v:Total' && !same(tileTitles(), start);
    R.chk.arrowShown = vis(sortArrow()) && text(sortArrow()) === '\u2191';
    sortArrow().click(); await pvSettle(function () { return ariaOf(q('#pivotResultTable thead th.pivot-grand-total')) === 'descending'; });
    var b2 = tileBigs();
    R.chk.flip = mono(b2, 'desc') && tilesFollow() && text(sortArrow()) === '\u2193' && sortSel().value === 'v:Total';
    // the pivot's own path (a heading's menu): the list shows it
    var v0 = val[0], th0 = v0 ? pvTh(v0.label) : null;
    if (th0) { window.Penumbra.pivotMenu.sort(th0, 'desc'); await pvSettle(function () { return ariaOf(th0) === 'descending'; }); }
    R.info.back = { key: v0 && v0.key, sel: sortSel().value, arrow: text(sortArrow()) };
    R.chk.readsBack = !!th0 && sortSel().value === v0.key && text(sortArrow()) === '\u2193' && mono(tileVals(v0.label), 'desc');
    // a tile's value: Sort ascending by ITS heading (the field's label on the tile = the heading's words)
    var lf = pvTiles().filter(function (c) { return qa('.pnb-card-pvfields dd[data-pvc]', c).length > 1; })[0], dd = lf ? qa('.pnb-card-pvfields dd[data-pvc]', lf)[1] : null, lab = dd ? text(dd.previousElementSibling) : null;
    if (dd) { rclick(dd); await sleep(150); }
    var a1 = acts(), it1 = menu() ? q('.pnb-hm-item[data-act="tileSortAsc"]', menu()) : null;
    R.info.valMenu = { lab: lab, acts: a1, label: it1 ? text(it1) : null, title: it1 ? it1.getAttribute('title') : null, wordy: wordy() };
    var okLabels = !!it1 && text(it1) === 'Sort by ' + lab + ': ascending' && a1.indexOf('tileSortDesc') >= 0   // (menufix2: the column named) && a1.indexOf('cardSize') > a1.indexOf('tileSortAsc') && wordy().length === 0;
    if (it1) { it1.click(); await pvSettle(function () { return ariaOf(pvTh(lab)) === 'ascending'; }); }
    R.chk.valueMenuSorts = okLabels && ariaOf(pvTh(lab)) === 'ascending' && mono(tileVals(lab), 'asc') && sortSel().value === 'v:' + lab && !menu();
    // the same value again: its ascending ticked, Clear sort offered; Clear sort: nothing sorted, the pivot's own order
    dd = pvTiles().filter(function (c) { return qa('.pnb-card-pvfields dd[data-pvc]', c).length > 1; })[0]; dd = dd ? qa('.pnb-card-pvfields dd[data-pvc]', dd).filter(function (x) { return text(x.previousElementSibling) === lab; })[0] : null;
    if (dd) { rclick(dd); await sleep(150); }
    var it2 = menu() ? q('.pnb-hm-item[data-act="tileSortAsc"]', menu()) : null, clr = menu() ? q('.pnb-hm-item[data-act="tileSortClear"]', menu()) : null;
    R.info.again = { checked: it2 ? it2.getAttribute('aria-checked') : null, clear: !!clr };
    if (clr) { clr.click(); await pvSettle(function () { return !anySorted(); }); }
    R.chk.clearFromMenu = !!it2 && it2.getAttribute('aria-checked') === 'true' && !!clr && !anySorted() && same(tileTitles(), start) && sortSel().value === '' && !vis(sortArrow());
    // a tile's title: Sort Z to A by the row field
    var tt = q('.pnb-card-title', pvTiles()[0]); rclick(tt); await sleep(150);
    var it3 = menu() ? q('.pnb-hm-item[data-act="tileSortDesc"]', menu()) : null;
    R.info.titleMenu = { label: it3 ? text(it3) : null, acts: acts() };
    var okT = !!it3 && text(it3) === 'Sort by ' + fld[0].label + ': descending' && !!menu() && text(q('.pnb-hm-item[data-act="tileSortAsc"]', menu())) === 'Sort by ' + fld[0].label + ': ascending';   // (menufix2)
    if (it3) { it3.click(); await pvSettle(function () { return ariaOf(pvTh(fld[0].label)) === 'descending'; }); }
    R.chk.titleMenuSorts = okT && ariaOf(pvTh(fld[0].label)) === 'descending' && sortSel().value === 'f0' && tilesFollow();
    // the big number: the Total's heading; the grand total tile: no sorts
    rclick(q('.pnb-card-bigval', pvTiles()[0])); await sleep(150);
    var it4 = menu() ? q('.pnb-hm-item[data-act="tileSortAsc"]', menu()) : null, t4 = it4 ? it4.getAttribute('title') : '';
    // (menufix2) the columns' order, where the pivot has a column field: offered on a tile, its pick the pivot's own toggle
    var csi = q('#pivotResultTable .col-sort-icon'), cAsc = menu() ? q('.pnb-hm-item[data-act="tileColsAsc"]', menu()) : null, cDesc = menu() ? q('.pnb-hm-item[data-act="tileColsDesc"]', menu()) : null;
    var cWas = csi ? csi.getAttribute('data-col-sort') : null;
    R.info.cols = { csi: !!csi, was: cWas, asc: cAsc ? text(cAsc) + '|' + cAsc.getAttribute('aria-checked') : null, desc: cDesc ? text(cDesc) : null };
    if (cDesc && cWas !== 'desc') { cDesc.click(); await sleep(600); }
    var csi2 = q('#pivotResultTable .col-sort-icon');
    R.chk.colsSort = csi ? (!!cAsc && !!cDesc && /^Sort fields by .+: ascending$/.test(text(q('.pnb-hm-label', cAsc))) && !!csi2 && csi2.getAttribute('data-col-sort') === 'desc') : (!cAsc && !cDesc);
    if (csi2 && csi2.getAttribute('data-col-sort') === 'desc' && cWas !== 'desc') { csi2.click(); await sleep(600); }
    if (!menu() && it4) { rclick(q('.pnb-card-bigval', pvTiles()[0])); await sleep(150); }
    if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    var lastT = cards()[cards().length - 1];   // (gtlast) the Grand Total the last tile, a sort or not
    rclick(q('.pnb-card-bigval', lastT) || q('.pnb-card-title', lastT)); await sleep(150);   // (its big number: a tfoot cell)
    var a5 = acts(); if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    R.info.bigMenu = { title: t4, totalActs: a5 };
    R.chk.bigAndTotal = /of Total,/.test(t4 || '') && lastT.classList.contains('is-total') && !cards()[0].classList.contains('is-total') && a5.length > 0 && a5.every(function (x) { return x.indexOf('tileSort') !== 0; });
    // Sort: none: every level off, the tiles in the pivot's own order
    setSort(''); await pvSettle(function () { return !anySorted(); });
    R.chk.noneClears = !anySorted() && same(tileTitles(), start) && sortSel().value === '' && !vis(sortArrow()) && !!C().pvSorts && C().pvSorts().now === null;
    // Quick actions' Sort the cards...: the Cards card open, its list focused
    var oo = C().openSort ? C().openSort() : false; await sleep(120);
    R.info.open = { ret: oo, open: q('#sbCardsSeg').classList.contains('sb-open'), act: document.activeElement && (document.activeElement.id || document.activeElement.tagName) };
    R.chk.openSort = oo === true && q('#sbCardsSeg').classList.contains('sb-open') && document.activeElement === sortSel() && q('#sbCardsOpen').getAttribute('aria-expanded') === 'true';
    keyOn(sortSel(), 'Escape'); await sleep(80);
    // the pivot as a table: no list (its headings sort it)
    await pickView('table');
    R.chk.tableHides = !vis(sortSel()) && !vis(sortArrow()) && canSortNow() === false;
  };
  function lay() { return q('#spCardsSection'); }
  // (round N; round P: Settings > Cards gone) the viewer's setup through the window: a title and
  // fields picked (drawn, kept as the viewer's whole setup, never the report's), Use the report's; a round L layout
  // ({ title, fields }) seeded: drawn, shown in the window, the report's untouched
  S.clayout = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    C().sync(); await sleep(100);
    R.info.sec = { hidden: lay() ? lay().hidden : null, btn: !!q('#spCardConfigBtn') };
    R.chk.sectionGone = !lay() && !q('#spCardConfigBtn') && !q('#spCardTitle') && !!q('.sp-columns-section');   // (round P) Settings > Cards is gone
    var opened = C().openConfig(); await sleep(250);
    R.chk.paletteOpens = opened === true && C().canConfig() === true && cfgShown() && document.activeElement === q('#pnbCcfgSize');
    setSel('pnbCcfgTitle1', 'V_STATUS'); await sleep(250);
    R.chk.titlePicked = !!slots() && slots().title === 'V_STATUS' && text(q('.pnb-card-title', cards()[0])) === tdText(shownRows()[0], 'V_STATUS');
    var dc = cchip('V_DATE'); if (dc && dc.checked) dc.click();
    ['V_AMOUNT', 'V_ID'].forEach(function (n) { var c = cchip(n); if (c) { c.click(); } }); await sleep(250);
    R.info.slots = slots();
    R.chk.fieldsPicked = !!slots() && same(slots().fields, ['V_ID', 'V_AMOUNT']) && same(qa('.pnb-card-fields dd[data-col]', cards()[0]).map(function (d) { return d.getAttribute('data-col'); }), ['V_ID', 'V_AMOUNT']);
    var pc = mine();
    R.info.pref = pc;
    R.chk.keptAsPref = !!pc && pc.own === 1 && pc.title === 'V_STATUS' && same(pc.fields, ['V_ID', 'V_AMOUNT']) && !cbtn('pnb-ccfg-reset').disabled;
    R.chk.authorUntouched = same(C().report(), { title: 'V_NAME', fields: ['V_DATE'] }) && !!bsoCards() && bsoCards().title === 'V_STATUS';   // (cfix) the report's own until a Save; an editor's Save writes the cards shown
    R.info.bso = bsoCards();
    cbtn('pnb-ccfg-reset').click(); await sleep(250);
    R.chk.resetBack = R.chk.titlePicked === true && slots().title === 'V_NAME' && same(slots().fields, ['V_DATE']) && !mine() && q('#pnbCcfgTitle1').value === 'V_NAME'
      && cbtn('pnb-ccfg-reset').disabled && /report's cards/.test(text(cbtn('pnb-ccfg-note')));
    C().closeConfig();
  };
  S.clayoutB = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    C().sync(); await sleep(100);
    R.info.slots = slots();
    R.chk.seededDrawn = !!slots() && slots().title === 'V_STATUS' && same(slots().fields, ['V_ID', 'V_AMOUNT']);
    R.chk.formIsAuthors = same(C().report(), { title: 'V_NAME', fields: ['V_DATE'] }) && !!bsoCards() && bsoCards().title === 'V_STATUS' && same(bsoCards().fields, ['V_ID', 'V_AMOUNT']);   // (cfix) an editor's Save writes the cards shown
    C().openConfig(); await until(cfgShown, 3000);
    R.chk.seededShown = q('#pnbCcfgTitle1').value === 'V_STATUS' && cchip('V_ID').checked && cchip('V_AMOUNT').checked && !cchip('V_DATE').checked && text(q('#pnbCcfgFieldsCount')) === ofShown(2) && !cbtn('pnb-ccfg-reset').disabled;   // (cfix) sixteen
  };

  S.pvfind = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true && !!FD(); }, 10000);
    // a value on a leaf tile's fields (Standard), its label as the tile draws it
    var leaf = cards().filter(function (c) { return !c.classList.contains('is-total') && /^[A-Za-z][A-Za-z0-9 ]*$/.test(text(q('.pnb-card-title', c)) || ''); })[0];
    var title = leaf ? text(q('.pnb-card-title', leaf)) : null;
    var dds = leaf ? qa('.pnb-card-pvfields dd[data-pvc]', leaf).filter(function (d) { return /\d/.test(text(d)); }) : [], dd = dds[1] || dds[0];
    var v = dd ? text(dd) : null, label = dd ? text(dd.previousElementSibling) : null;
    // (round U) three measures, nested rows: the Sort list names each value as the tile does ("Open N"), a total per
    // measure, both row fields; a value's own menu sorts by ITS heading
    var pss = C().pvSorts ? C().pvSorts() : { list: [] }, pvals = pss.list.filter(function (e) { return e.kind === 'value'; }).map(function (e) { return e.label; }), ptot = pss.list.filter(function (e) { return e.kind === 'total'; }).map(function (e) { return e.label; });
    var pdts = leaf ? qa('.pnb-card-pvfields dt', leaf).map(text) : [], pbig = leaf ? text(q('.pnb-card-big small', leaf)) : null;
    // (a later child: its row has the leaf label alone, no parent cell - a heading counted from the row's start is off)
    var srows = pvShownRows(), stile = null;
    cards().forEach(function (c, i) { var tr = srows[i - 1]; if (!stile && i > 0 && tr && tr.hasAttribute('data-pivot-row') && qa('td[data-row-field]', tr).length === 1 && qa('.pnb-card-pvfields dd[data-pvc]', c).filter(function (d) { return /\d/.test(text(d)); }).length > 1) stile = c; });
    var sdds = stile ? qa('.pnb-card-pvfields dd[data-pvc]', stile).filter(function (d) { return /\d/.test(text(d)); }) : [], sdd = sdds[1] || sdds[0], slabel = sdd ? text(sdd.previousElementSibling) : null;
    if (sdd) { rclick(sdd); await sleep(150); }
    var sit = menu() ? q('.pnb-hm-item[data-act="tileSortAsc"]', menu()) : null;
    R.info.pvSortLabels = { vals: pvals.slice(0, 8), tot: ptot, dts: pdts.slice(0, 6), big: pbig, item: sit ? sit.getAttribute('title') : null, label: slabel, tile: stile ? text(q('.pnb-card-title', stile)) : null };
    R.chk.sortLabels = pvals.length >= 6 && ptot.length === 3 && pdts.length > 0 && pdts.every(function (x) { return pvals.indexOf(x) >= 0; }) && !!pbig && ptot.indexOf(pbig) >= 0
      && pss.list.filter(function (e) { return e.kind === 'field'; }).length === 2 && !!sit && !!slabel && (sit.getAttribute('title') || '').indexOf('of ' + slabel + ',') > 0;
    if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(100); }
    // Compact: the tile shows its title and its big number - the value is named on it, by that same label
    C().setSize('compact'); await until(function () { return host().classList.contains('is-compact'); }, 4000); await sleep(400);
    FD().open(v); await findSettle(); await sleep(300);
    var tile = cards().filter(function (c) { return text(q('.pnb-card-title', c)) === title; })[0], ln = tile ? q('.pnb-card-found.is-find', tile) : null;
    R.info.pv = { title: title, v: v, label: label, line: ln ? text(ln) : null, lines: foundLines('find').slice(0, 3).map(text) };
    R.chk.namedAsField = !!label && /\s/.test(label) && !!ln && text(ln).replace(/^Found in: /, '').split(', ').indexOf(label) >= 0;
    FD().close(); C().setSize('standard');
  };
  // ---- (round O) a card's white space; the details past the page; the status bar's Cards segment ---------------------
  function textRect(el) {   // the union of the element's text boxes, or null
    var rg = document.createRange(), w = document.createTreeWalker(el, 4), n, o = null;
    while ((n = w.nextNode())) {
      if (!/\S/.test(n.nodeValue)) continue;
      rg.selectNodeContents(n); var rs = rg.getClientRects();
      for (var i = 0; i < rs.length; i++) { var x = rs[i]; if (!o) o = { left: x.left, right: x.right, top: x.top, bottom: x.bottom }; else { o.left = Math.min(o.left, x.left); o.right = Math.max(o.right, x.right); o.top = Math.min(o.top, x.top); o.bottom = Math.max(o.bottom, x.bottom); } }
    }
    return o;
  }
  function fieldMenu(a) { return a.indexOf('cardsTable') >= 0 && (a.indexOf('sortAsc') >= 0 || a.indexOf('cellFilter') >= 0 || a.indexOf('filterMenu') >= 0); }
  function cardMenu(a) { return a.indexOf('cardsTable') >= 0 && a.indexOf('cardConfig') >= 0 && a.indexOf('sortAsc') < 0 && a.indexOf('cellFilter') < 0 && a.indexOf('filterMenu') < 0 && a.indexOf('hide') < 0; }
  function moveAt(el, x, y) { el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window })); }
  function flatKept() { return qa('#resultsTable > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden'); }); }
  function rppNow() { var s = q('#rowsPerPageSelector'); return s ? parseInt(s.value, 10) : NaN; }
  function expPos(g, all, rpp) {   // the details window's count, as it should read
    var s = (g + 1).toLocaleString() + ' of ' + all.toLocaleString() + ' cards';
    if (rpp > 0 && all > rpp) { var pg = Math.floor(g / rpp), onp = Math.min(rpp, all - pg * rpp); s += ' Page ' + (pg + 1) + ' of ' + Math.ceil(all / rpp) + ': ' + (g - pg * rpp + 1) + ' of ' + onp + ' on this page'; }
    return s;
  }
  async function menuAt(el, x, y) { if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(60); } var ev = rclick(el, { x: x, y: y }); await sleep(80); return { ev: ev, a: acts() }; }
  S.cwhite = async function () {
    await until(function () { return on() && cards().length === 200; }, 8000);
    var c = cards()[1], dd = q('.pnb-card-fields dd[data-col="V_DATE"]', c), tr = textRect(dd), r = dd.getBoundingClientRect(), my = (tr.top + tr.bottom) / 2;
    var wx = Math.min(r.right - 2, tr.right + 24);
    R.info.dd = { text: tr, box: [r.left, r.right], wx: wx };
    // a value's text: its column's menu, marked
    var m = await menuAt(dd, tr.left + 3, my);
    R.chk.textField = m.ev.defaultPrevented && fieldMenu(m.a) && dd.classList.contains('is-menu-for');
    // the white space beside it (past the margin): the card's own menu, the card's title on top
    m = await menuAt(dd, wx, my); R.info.whiteActs = m.a.slice(0, 10);
    R.chk.whiteCard = wx > tr.right + 6 && m.ev.defaultPrevented && cardMenu(m.a) && text(q('.pnb-hm-name', menu())) === text(q('.pnb-card-title', c));
    // a small margin round the text is still the field's
    m = await menuAt(dd, tr.right + 2, my);
    R.chk.marginField = fieldMenu(m.a);
    // the title's white space, the big number's: the card's; the pill and the bar (no text): their fields'
    var tt = q('.pnb-card-title', c), ttr = textRect(tt), tbox = tt.getBoundingClientRect();
    m = await menuAt(tt, Math.min(tbox.right - 2, ttr.right + 24), (ttr.top + ttr.bottom) / 2);
    R.chk.titleWhite = tbox.right - 2 > ttr.right + 6 && cardMenu(m.a);
    var bg = q('.pnb-card-big', c), btr = textRect(bg), bbox = bg.getBoundingClientRect();
    m = await menuAt(bg, Math.min(bbox.right - 2, btr.right + 24), (btr.top + btr.bottom) / 2);
    R.chk.bigWhite = bbox.right - 2 > btr.right + 6 && cardMenu(m.a);
    R.info.parts = { title: [ttr && ttr.right, tbox.right], big: [btr && btr.right, bbox.right] };
    var pl = q('.pnb-card-pill', c), pr = pl.getBoundingClientRect();
    m = await menuAt(pl, pr.left + 2, (pr.top + pr.bottom) / 2);
    R.chk.pillField = fieldMenu(m.a);
    var mt = q('.pnb-card-meter', c), mr = mt.getBoundingClientRect();
    m = await menuAt(mt, (mr.left + mr.right) / 2, (mr.top + mr.bottom) / 2);
    R.chk.barField = fieldMenu(m.a);
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(60);
    // the lit field: on its value's text, never its white space nor its label
    moveAt(dd, tr.left + 3, my); await sleep(30);
    var hotText = dd.classList.contains('is-hot'), hbg = getComputedStyle(dd).backgroundColor, lbg = getComputedStyle(dd.previousElementSibling).backgroundColor;
    moveAt(dd, wx, my); await sleep(30);
    var hotWhite = dd.classList.contains('is-hot');
    var dt = dd.previousElementSibling, dr = dt.getBoundingClientRect(); moveAt(dt, dr.left + 3, (dr.top + dr.bottom) / 2); await sleep(30);
    R.info.hot = { text: hotText, white: hotWhite, bg: hbg, lbg: lbg, n: qa('.is-hot').length };
    R.chk.hotOnText = hotText;
    R.chk.hotNotWhite = !hotWhite && !dd.classList.contains('is-hot') && qa('.is-hot').every(function (x) { return x === dt; });   // (cfix) the label lights for its own (heading's) menu
    R.chk.hotLit = hotText && hbg !== 'rgba(0, 0, 0, 0)' && hbg !== 'transparent' && hbg === lbg;
    // the details window: a value's text, its cell's menu; its white space, the card's
    q('.pnb-card-fields dt', c).click(); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var ddd = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]'), dtr = textRect(ddd), dbox = ddd.getBoundingClientRect(), dmy = (dtr.top + dtr.bottom) / 2;
    m = await menuAt(ddd, dtr.left + 3, dmy);
    // (menufix2 I1) the details window's field menu: the cell's items with Configure cards, never Show as table
    R.chk.detTextField = (m.a.indexOf('cellFilter') >= 0 || m.a.indexOf('filterMenu') >= 0) && m.a.indexOf('cardConfig') >= 0 && m.a.indexOf('cardsTable') < 0 && detOpen();
    m = await menuAt(ddd, Math.min(dbox.right - 2, dtr.right + 30), dmy);
    R.chk.detWhiteCard = dbox.right - 2 > dtr.right + 6 && m.a.indexOf('sortAsc') < 0 && m.a.indexOf('cellFilter') < 0 && m.a.indexOf('hide') < 0 && detOpen();
    R.info.detWhite = { acts: m.a.slice(0, 8), text: dtr, box: [dbox.left, dbox.right] };
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(60);
    C().closeDetails();
  };
  S.cdetpage = async function () {
    await until(function () { return on() && cards().length === 25; }, 8000);
    var all = flatKept(), n = all.length, rpp = 25, t = function (i) { return tdText(all[i], 'V_ID'); };   // (the guessed title)
    // the page's last card: the count over every card, the page; Next on
    q('.pnb-card-fields dt', cards()[24]).click(); await until(function () { return detOpen(); }, 3000); await sleep(150);
    R.info.pos = [detPos(), expPos(24, n, rpp)];
    R.chk.posAll = detOpen() && detPos() === expPos(24, n, rpp);
    R.chk.nextEnabled = !q('#pnbCardDetails .pnb-cdet-next').disabled;
    // Next: the next page, its first card in the window (selected), the window's count
    q('#pnbCardDetails .pnb-cdet-next').click(); await until(function () { return detOpen() && detTitle() === t(25); }, 4000); await sleep(150);
    var cs = cards();
    R.info.turn = { title: detTitle(), want: t(25), at: C().details().at, n: cs.length, first: cs[0] && cs[0].getAttribute('data-row'), pos: detPos() };
    R.chk.nextTurns = detOpen() && detTitle() === t(25) && C().details().at === 0 && cs.length === 25 && cs[0].getAttribute('data-row') === String(rowIdx(all[25])) && cs[0].getAttribute('aria-current') === 'true';
    R.chk.posPage = detPos() === expPos(25, n, rpp);
    // Previous at a page's first card: the page before, its last card
    q('#pnbCardDetails .pnb-cdet-prev').click(); await until(function () { return detOpen() && detTitle() === t(24); }, 4000); await sleep(150);
    R.chk.prevTurns = detOpen() && detTitle() === t(24) && C().details().at === 24;
    // the Right key goes past the page too
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'ArrowRight'); await until(function () { return detOpen() && detTitle() === t(25); }, 4000); await sleep(100);
    R.chk.keysTurn = detOpen() && detTitle() === t(25);
    // the last page's last card: Next off, Previous on
    C().closeDetails(); await sleep(80);
    q('#lastPageBtn').click(); await until(function () { return cards().length > 0 && cards()[cards().length - 1].getAttribute('data-row') === String(rowIdx(all[n - 1])); }, 4000); await sleep(150);
    var cl = cards(); q('.pnb-card-fields dt', cl[cl.length - 1]).click(); await until(function () { return detOpen(); }, 3000); await sleep(150);
    R.chk.lastOff = detOpen() && q('#pnbCardDetails .pnb-cdet-next').disabled && !q('#pnbCardDetails .pnb-cdet-prev').disabled && detPos() === expPos(n - 1, n, rpp);
    R.info.last = detPos();
    C().closeDetails();
  };
  S.cdetmore = async function () {
    await until(function () { return on() && cards().length === 1000; }, 20000);
    var all = flatKept(), n = all.length;
    q('.pnb-card-fields dt', cards()[999]).click(); await until(function () { return detOpen(); }, 3000); await sleep(150);
    R.info.pos = [detPos(), expPos(999, n, NaN), n];
    R.chk.posMore = detOpen() && n === 1003 && detPos() === expPos(999, n, NaN) && !q('#pnbCardDetails .pnb-cdet-next').disabled;
    var want = tdText(all[1000], 'V_ID');   // (the guessed title)
    q('#pnbCardDetails .pnb-cdet-next').click(); await until(function () { return detOpen() && C().details().at === 1000; }, 8000); await sleep(150);
    R.info.more = { at: C().details().at, n: cards().length, title: detTitle(), want: want, pos: detPos() };
    R.chk.nextDraws = detOpen() && cards().length === 1003 && C().details().at === 1000 && detTitle() === want && detPos() === expPos(1000, n, NaN);
    C().closeDetails();
  };
  function segEl() { return q('#sbCardsSeg'); }
  function segOpen() { return !!segEl() && segEl().classList.contains('sb-open'); }
  S.cseg = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var g = segEl(), pop = q('#sbCardsPop');
    R.chk.segShown = !!g && vis(g) && !g.classList.contains('sb-opt') && !!g.previousElementSibling && g.previousElementSibling.id === 'sbColsSeg';
    R.chk.controlsIn = !!pop && pop.contains(sw()) && pop.contains(sizeSel()) && pop.contains(q('#pnbCardsSort')) && pop.contains(q('#pnbCardsSortDir')) && !!q('#sbCardsConfig', pop) && !q('#resultCount + #pnbCardsSwitch');
    R.chk.chipCards = text(q('#sbCardsChip')) === 'Cards' && !q('#sbCardsChip').classList.contains('sb-off');
    R.chk.fieldsWord = text(q('#sbColsOpen .sb-lab')) === 'Fields' && text(q('#sbColsPopHead')) === 'Fields';
    R.chk.cardsRowsShown = !q('#sbCardsSizeRow').hidden && !q('#sbCardsSortRow').hidden && vis(sizeSel()) && vis(q('#pnbCardsSort')) && !q('#sbCardsConfig').hidden;
    // its trigger opens its card (main.js, as the bar's other cards) and closes it
    q('#sbCardsOpen').click(); await sleep(80);
    var o1 = segOpen() && q('#sbCardsOpen').getAttribute('aria-expanded') === 'true';
    q('#sbCardsOpen').click(); await sleep(80);
    R.chk.opens = o1 && !segOpen() && q('#sbCardsOpen').getAttribute('aria-expanded') === 'false';
    R.info.open = { o1: o1, now: segOpen(), aria: q('#sbCardsOpen').getAttribute('aria-expanded') };
    // Escape inside it: closed, the focus back on its trigger
    q('#sbCardsOpen').click(); await sleep(80); sizeSel().focus();
    keyOn(sizeSel(), 'Escape'); await sleep(80);
    R.chk.escFocus = !segOpen() && document.activeElement === q('#sbCardsOpen');
    R.info.esc = { open: segOpen(), act: document.activeElement && (document.activeElement.id || document.activeElement.tagName) };
    // a pick inside keeps it open
    q('#sbCardsOpen').click(); await sleep(80); setSel('pnbCardsSize', 'large'); await sleep(150);
    R.chk.pickKeepsOpen = segOpen() && host().classList.contains('is-large');
    // Configure cards...: the card closes, the window opens; closed, the focus back on the trigger
    q('#sbCardsConfig').focus(); q('#sbCardsConfig').click(); await sleep(150);   // (a real click focuses the button first)
    var up = C().configOpen() === true && !segOpen();
    C().closeConfig(); await sleep(80);
    R.chk.configBtn = up && document.activeElement === q('#sbCardsOpen');
    R.info.cfg = { up: up, act: document.activeElement && (document.activeElement.id || document.activeElement.tagName) };
    // the table: the chip says so, Cols again, the size and Sort rows gone, the segment stays
    await pickView('table');
    R.chk.tableWords = text(q('#sbCardsChip')) === 'Table' && q('#sbCardsChip').classList.contains('sb-off') && text(q('#sbColsOpen .sb-lab')) === 'Cols' && text(q('#sbColsPopHead')) === 'Columns'
      && q('#sbCardsSizeRow').hidden && q('#sbCardsSortRow').hidden && vis(segEl());
  };
  // (round P, cxl2) Extra large: a card whose fields are all short lays them out in two columns - the first half down the
  // left, the rest down the right, each pair on its row, no value wrapped; the card with a long value keeps one column; a
  // value grown long in place goes back to one column, short again back to two; never in the details window, with one
  // field or at Large; on a phone (cxl2ph) none
  function fdl(c) { return q('.pnb-card-fields', c); }
  function split2(c) { var d = fdl(c); return !!d && d.classList.contains('is-2col'); }
  function oneLine(el) {   // every word of the value on one line (its text rects' tops within 4px)
    var rg = document.createRange(), w = document.createTreeWalker(el, 4), t, lo = Infinity, hi = -Infinity;
    while ((t = w.nextNode())) { if (!/\S/.test(t.nodeValue)) continue; rg.selectNodeContents(t); Array.prototype.forEach.call(rg.getClientRects(), function (r) { if (r.width > 0) { lo = Math.min(lo, r.top); hi = Math.max(hi, r.top); } }); }
    return hi >= lo && hi - lo < 4;
  }
  function longCard() { return cards().filter(function (c) { return text(q('.pnb-card-title', c)) === 'Long status row'; })[0] || null; }
  S.cxl2 = async function () {
    await until(function () { return on() && cards().length === 300 && host().classList.contains('is-xl'); }, 10000);
    await until(function () { return !!C().split() && C().split().split > 0; }, 4000); await sleep(150);
    // a redraw read in the same task: split already (no timer has run between the draw and this read)
    C().redraw(); var syncSplit = qa('#pnbCardsHost .pnb-card-fields.is-2col').length;
    R.chk.drawnSplit = syncSplit === 299;
    await sleep(150);
    var cs = cards(), lc = longCard(), sp = C().split(), others = cs.filter(function (c) { return c !== lc; });
    R.info.split = { sp: sp, n: cs.length, long: !!lc, w: fdl(cs[0]) && fdl(cs[0]).clientWidth, notSplit: others.filter(function (c) { return !split2(c); }).length };
    R.chk.splitShort = !!lc && others.length === 299 && others.every(split2) && !!sp && sp.split === 299 && sp.lists === 300;
    R.chk.longStays = !!lc && !split2(lc) && qa('dd', fdl(lc)).length === 4;
    // the order reads on: the first two fields down the left, the next two down the right
    var c0 = others[0], dts = qa(':scope > dt', fdl(c0)), dds = qa(':scope > dd', fdl(c0));
    function rc(e) { return e.getBoundingClientRect(); }
    var r = dts.map(rc), v = dds.map(rc);
    R.info.pos = r.map(function (x) { return [Math.round(x.left), Math.round(x.top)]; });
    R.chk.columnMajor = dts.length === 4 && Math.abs(r[0].left - r[1].left) < 1 && Math.abs(r[2].left - r[3].left) < 1 && r[2].left > v[0].right - 1
      && Math.abs(r[0].top - r[2].top) < 1 && Math.abs(r[1].top - r[3].top) < 1 && r[1].top > r[0].top + 4 && dts[2].classList.contains('is-cf2') && !dts[1].classList.contains('is-cf2');
    R.chk.pairsAligned = dts.length === 4 && dts.every(function (d, i) { return Math.abs(r[i].top - v[i].top) < 2 && v[i].left > r[i].left; })
      && v[0].right <= r[2].left + 1 && v[2].right <= fdl(c0).getBoundingClientRect().right + 1;
    R.chk.noWrap = others.slice(0, 40).every(function (c) { return qa(':scope > dd', fdl(c)).every(oneLine); });
    // a value grown long in place: that card back to one column (read in one column again), the others kept; short again: two
    var dv = dds[1], was = dv.innerHTML;
    dv.textContent = 'Waiting on the sponsor for the final signed agreement and its budget pages';
    await until(function () { return !split2(c0); }, 3000); await sleep(100);
    R.chk.regrowUnsplits = !split2(c0) && split2(others[1]) && split2(others[2]);
    dv.innerHTML = was;
    await until(function () { return split2(c0); }, 3000); await sleep(100);
    R.chk.shrinkSplits = split2(c0) && C().split().split === 299;
    // the details window: never split
    C().openDetails(c0); await until(detOpen, 3000); await sleep(150);
    R.chk.detailsNone = detOpen() && !q('#pnbCardDetails .is-2col') && split2(c0);
    C().closeDetails(); await sleep(100);
    // one field: none
    C().openConfig(); await until(cfgShown, 3000);
    ['V_STATUS', 'V_DATE', 'V_AMOUNT'].forEach(function (n) { var ch = cchip(n); if (ch && ch.checked) ch.click(); });
    await until(function () { return !!slots() && slots().fields.length === 1; }, 3000); await sleep(250);
    R.info.one = { fields: slots() && slots().fields, sp: C().split(), lists: qa('#pnbCardsHost .is-2col').length };
    R.chk.oneFieldNone = !!slots() && same(slots().fields, ['V_ID']) && !q('#pnbCardsHost .is-2col') && C().split().split === 0;
    cbtn('pnb-ccfg-reset').click(); await sleep(250); C().closeConfig();
    await until(function () { return C().split() && C().split().split === 299; }, 3000);
    // Large: none
    C().setSize('large'); await until(function () { return host().classList.contains('is-large'); }, 3000); await sleep(250);
    R.chk.largeNone = host().classList.contains('is-large') && !q('#pnbCardsHost .is-2col') && same(C().split(), { lists: 0, split: 0 });
    C().setSize('xl'); await until(function () { return host().classList.contains('is-xl') && C().split() && C().split().split === 299; }, 4000);
    if (P.get('shot')) { window.scrollTo(0, 0); await sleep(200); }
  };
  S.cxl2ph = async function () {
    await until(function () { return on() && cards().length === 300; }, 10000); await sleep(300);
    R.info.ph = { w: window.innerWidth, sp: C().split(), xl: host().classList.contains('is-xl') };
    R.chk.phoneNone = window.innerWidth <= 600 && host().classList.contains('is-xl') && !q('#pnbCardsHost .is-2col') && !!C().split() && C().split().split === 0;
  };

  // (round P, colsview) the status bar's Cols card ends with the Layout line: table, Switch to cards layout, on a report
  // with no card setup (the Cards segment not shown yet); the link shows the cards, closes the card, puts the focus on the
  // count, the Cards segment then shown; the line reads cards and Switch to table layout, back to the table. What cards are
  // for: the switch's two options, the link, the table's Show as cards
  function cv() { return q('#sbColsView'); }
  // (2026-11-12) the Layout line's Table / Cards switch (round P's link went)
  function cvOpt(view) { return q('#sbColsViewSeg .pnb-cseg-opt[data-view="' + view + '"]'); }
  function cvSel() { var s = q('#sbColsViewSeg .pnb-cseg-opt.is-selected'); return s ? s.getAttribute('data-view') : null; }
  function colsOpen() { return q('#sbColsSeg').classList.contains('sb-cl-open'); }
  S.ccolsview = async function () {
    // (2026-11-12, suite catch-up) the Layout line is a Table / Cards switch (#sbColsViewSeg, the Cards card's shape,
    // painted by paintSwitch), not round P's "Switch to cards layout" link: a pick keeps the Cols card open (the switch
    // answers on its own node), the arrow keys move along it, the focus on the picked option. The check ids are round
    // P's; what they check is the switch's.
    await until(function () { return !!C() && !!window.Penumbra.cardsHost && window.Penumbra.cardsHost.loaded(); }, 8000); C().sync(); await sleep(150);
    var pu = C().purpose();
    R.info.cv = { disp: cv() && cv().style.display, sel: cvSel(), opts: qa('#sbColsViewSeg .pnb-cseg-opt').map(function (o) { return [o.getAttribute('data-view'), o.getAttribute('aria-checked'), o.tabIndex]; }), seg: segEl() && segEl().style.display };
    R.chk.lineShown = !!cv() && cv().style.display === '' && !!q('#sbColsPop') && q('#sbColsPop').contains(cv()) && cv().previousElementSibling === q('#sbColsList')
      && text(q('#sbColsView dt')) === 'Layout' && !!q('#sbColsViewSeg[role="radiogroup"]') && qa('#sbColsViewSeg .pnb-cseg-opt').length === 2
      && cvSel() === 'table' && cvOpt('table').getAttribute('aria-checked') === 'true' && cvOpt('table').tabIndex === 0 && cvOpt('cards').tabIndex === -1;
    R.chk.segHiddenBefore = !on() && !!segEl() && segEl().style.display === 'none' && !C().switchShown();
    R.chk.purposeWords = /more detail than reads well across one line/.test(pu.cards) && /smaller/.test(pu.cards) && /any size works/.test(pu.cards) && /scanning and comparing many rows/.test(pu.table);
    var ti = C().tableItems({ th: fth('V_NAME') }), tc = ti && ti[0];
    // the count opens the card (main.js); the line is in it, on screen
    q('#sbColsOpen').click(); await sleep(120);
    R.chk.opensCols = colsOpen() && vis(cv()) && vis(cvOpt('cards'));
    R.info.open = { open: colsOpen(), ready: q('#sbColsSeg').classList.contains('sb-cl-ready') };
    // a pick: cards, the Cols card kept open, the switch on Cards, the Cards segment shown, the pick kept
    cvOpt('cards').click(); await until(function () { return on() && cards().length > 0; }, 6000); await sleep(150);
    R.info.sw = { on: on(), open: colsOpen(), sel: cvSel(), seg: segEl().style.display, pref: prefs().lrfix };
    R.chk.linkSwitches = on() && cards().length > 0 && colsOpen() && cvSel() === 'cards' && segEl().style.display === '' && (prefs().lrfix || {}).view === 'cards';
    R.info.titles = { cards: opt('cards') && opt('cards').title, table: opt('table') && opt('table').title, cvCards: cvOpt('cards').title, cvTable: cvOpt('table').title, menu: tc && tc.title };
    R.chk.purposeTitles = !!opt('cards') && opt('cards').title === 'Each row as a card. ' + pu.cards && opt('table').title === pu.table
      && cvOpt('cards').title === 'Each row as a card. ' + pu.cards && cvOpt('table').title === pu.table && !!tc && tc.act === 'showCards' && tc.title === 'The same rows drawn as cards. ' + pu.cards;
    R.chk.cardsWords = colsOpen() && cvOpt('cards').getAttribute('aria-checked') === 'true' && cvOpt('table').getAttribute('aria-checked') === 'false' && text(q('#sbColsPopHead')) === 'Fields';
    // the keyboard: an arrow moves along the switch (back to Table), the focus on the option it picked
    cvOpt('cards').focus(); keyOn(cvOpt('cards'), 'ArrowLeft'); await until(function () { return !on(); }, 6000); await sleep(150);
    R.info.key = { on: on(), act: document.activeElement && document.activeElement.getAttribute('data-view'), sel: cvSel() };
    R.chk.focusBack = !on() && cvSel() === 'table' && document.activeElement === cvOpt('table');
    // and by clicks: Cards, then Table - the table, the pick kept, the card still open, its head no longer Fields
    cvOpt('cards').click(); await until(function () { return on(); }, 6000); await sleep(150);
    cvOpt('table').click(); await until(function () { return !on(); }, 6000); await sleep(150);
    R.chk.backToTable = !on() && colsOpen() && (prefs().lrfix || {}).view === 'table' && cvSel() === 'table' && text(q('#sbColsPopHead')) !== 'Fields';
    if (P.get('shot')) { var cp = q('#sbCardsPop'); if (cp) cp.style.setProperty('display', 'none', 'important'); if (!colsOpen()) q('#sbColsOpen').click(); await sleep(250); }   // (the harness draws the Cards card open: hidden for the picture)
  };
  // (round Q) a pivot on link-valued fields (H_GROUP > H_GROUP2 down, V_STATUS across, each value an @@HTML link, as
  // ?id=int-col-mat's colleges and awards): no tile, details window or menu shows the marker or markup - a tile's
  // subtitle is its parent's text, its fields' labels the columns' texts; from the table, a column heading's Filter to
  // names its text; from a tile, a value's menu heading and its title's Filter to name texts, and Filter to filters
  function noMk(s) { return !/@@HTML|<a[\s>]|href=/i.test(String(s || '')); }
  S.pvhtml = async function () {
    await until(function () { return on() && cards().length > 2 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var cs = cards(), leaves = cs.filter(function (c) { return !c.classList.contains('is-total'); });
    var parents = qa('#pivotResultTable td[data-row-field="0"]').map(function (td) {   // its text without the collapse arrow / notes button, as a tile reads it
      var c = td.cloneNode(true); qa('.pivot-collapse-toggle, .journal-pvnote-btn, .pivot-other-count', c).forEach(function (x) { x.parentNode.removeChild(x); }); return text(c);
    });
    R.info.tiles = { n: cs.length, sub0: leaves[0] && text(q('.pnb-card-sub', leaves[0])), title0: leaves[0] && text(q('.pnb-card-title', leaves[0])), parents: parents.slice(0, 4), raw: (q('#pivotResultTable tr[data-pivot-row]') || { getAttribute: function () { return null; } }).getAttribute('data-pivot-row') };
    R.chk.noMarkup = cs.length > 2 && cs.every(function (c) { return noMk(c.textContent); }) && /@@HTML/.test(R.info.tiles.raw || '');
    var subs = leaves.map(function (c) { return text(q('.pnb-card-sub', c)); }).filter(Boolean);
    R.chk.subText = subs.length > 0 && parents.length > 0 && subs.every(function (s) { return parents.indexOf(s) >= 0; });
    var dts = qa('#pnbCardsHost .pnb-card-pvfields dt').map(function (d) { return text(d); });
    R.info.dts = dts.slice(0, 6);
    R.chk.fieldLabels = dts.length > 0 && dts.every(noMk) && dts.some(function (t) { return /^(Open|Closed|Pending)( |$)/.test(t); });
    // the details window
    C().openDetails(leaves[0]); await until(detOpen, 3000); await sleep(150);
    R.info.det = detOpen() ? q('#pnbCardDetails').textContent.replace(/\s+/g, ' ').slice(0, 240) : null;
    R.chk.detailsText = detOpen() && noMk(q('#pnbCardDetails').textContent) && text(q('#pnbCardDetails .pnb-card-sub')) === subs[0];
    C().closeDetails(); await sleep(100);
    // a tile value's menu: the pivot cell's, its heading the row / column path as text
    var dd = q('.pnb-card-pvfields dd[data-pvc]', leaves[0]); rclick(dd); await sleep(100);
    var mm = menu();
    R.info.valueMenu = mm ? { name: text(q('.pnb-hm-name', mm)), items: qa('.pnb-hm-item', mm).map(function (i) { return text(i); }) } : null;
    R.chk.valueMenuText = !!mm && noMk(mm.textContent) && noMk(qa('.pnb-hm-item', mm).map(function (i) { return i.getAttribute('title') || ''; }).join(' ')) && !!text(q('.pnb-hm-name', mm));
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // a tile title's menu: its row label's, Filter to / Exclude naming the label's text
    var t0 = text(q('.pnb-card-title', leaves[0]));
    rclick(q('.pnb-card-title', leaves[0])); await sleep(100);
    var lm = menu(), only = lm ? q('.pnb-hm-item[data-act="pvLabelOnly"]', lm) : null;
    R.info.labelMenu = lm ? { t0: t0, items: qa('.pnb-hm-item', lm).map(function (i) { return text(i); }), title: only && only.getAttribute('title') } : null;
    R.chk.labelMenuText = !!only && text(only) === 'Filter to "' + t0 + '"' && noMk(lm.textContent) && noMk(only.getAttribute('title') || '');
    // ...and its Filter to filters: the box holds the text, the pivot keeps that label's rows
    if (only) only.click();
    await until(function () { return /\S/.test(q('#tableSearch').value || ''); }, 4000); await sleep(700);
    var box = q('#tableSearch').value || '', left = qa('#pivotResultTable tbody tr[data-pivot-row]');
    R.info.filter = { box: box, rows: left.length, keys: left.slice(0, 3).map(function (tr) { return tr.getAttribute('data-pivot-row'); }) };
    R.chk.filterWorks = noMk(box) && box.indexOf(t0) >= 0 && left.length > 0 && left.every(function (tr) { return String(tr.getAttribute('data-pivot-row')).indexOf('>' + t0 + '<') >= 0; });
    // the table: a column heading's Filter to names the column's text
    C().set('table'); await until(function () { return !on(); }, 4000); await sleep(200);
    var th = qa('#pivotResultTable thead th').filter(function (h) { return /^(Open|Closed|Pending)$/.test(text(h)); })[0];
    if (th) rclick(th); await sleep(100);
    var hm = menu(), col = hm ? q('.pnb-hm-item[data-act="pvColOnly"]', hm) : null;
    R.info.colMenu = hm ? { th: th && text(th), items: qa('.pnb-hm-item', hm).map(function (i) { return text(i); }), title: col && col.getAttribute('title') } : { th: th && text(th) };
    R.chk.colHeadText = !!col && text(col) === 'Filter to "' + text(th) + '"' && noMk(col.getAttribute('title') || '') && noMk(hm.textContent);
    if (menu()) keyOn(document.activeElement, 'Escape');
  };
  // (round R) more fields per card: the report's ten (twelve at most) drawn; the window's count, its twelve and the kept
  // setup's; Show field labels off - the values alone (each label hidden for a screen reader, the value's hover title, the
  // value at the list's left), kept, the window showing it, made the report's default; at Extra large two value columns;
  // the details window naming every column; on again
  var TEN = ['V_ID', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS', 'H_CODE', 'H_NUM', 'H_DATE', 'H_MONEY', 'H_AMT'];
  function lblBox() { return q('#pnbCcfgLabels'); }
  function flip(b) { b.checked = !b.checked; b.dispatchEvent(new Event('change', { bubbles: true })); }
  S.cfields = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(150);
    var rep = C().report(), c0 = cards()[0], dl = q('.pnb-card-fields', c0), dds = qa(':scope > dd', dl);
    R.info.ten = { rep: rep && rep.fields, slots: slots() && slots().fields, dds: dds.map(function (d) { return d.getAttribute('data-col'); }) };
    R.chk.reportTen = !!rep && same(rep.fields, TEN);
    R.chk.tenDrawn = !!slots() && same(slots().fields, TEN) && dds.length >= 8 && same(dds.map(function (d) { return d.getAttribute('data-col'); }), TEN.filter(function (n) { return dds.some(function (d) { return d.getAttribute('data-col') === n; }); }));
    var dt0 = q(':scope > dt', dl);
    R.chk.labelsShown = !dl.classList.contains('is-nolabels') && !!dt0 && dt0.getBoundingClientRect().width > 10 && !dds[0].hasAttribute('title');
    // the window: ten of twelve; two more: twelve, the rest wait, the kept setup has twelve; untick them
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var ten = text(q('#pnbCcfgFieldsCount')), two = qa('#pnbCcfgFields input:not(:checked)').slice(0, 6);   // (cfix) sixteen
    two.forEach(function (b) { b.click(); }); await sleep(200);
    var took = two.filter(function (b) { return b.checked; });   // (cfix) the ones the cap let through
    var rest = qa('#pnbCcfgFields input:not(:checked)'), m12 = mine();
    R.info.win = { ten: ten, now: text(q('#pnbCcfgFieldsCount')), mine: m12 && m12.fields, rest: rest.length };
    R.chk.windowCount = /^10 of \d+$/.test(ten) && text(q('#pnbCcfgFieldsCount')) === ofShown(16) && took.length === 6 && rest.every(function (b) { return !b.disabled; }) && !!m12 && m12.fields.length === 16 && slots().fields.length === 16;   // (cardsweep3) no cap
    took.forEach(function (b) { b.click(); }); await sleep(200);
    R.chk.labelsBox = !!lblBox() && lblBox().checked === true;
    // labels off
    flip(lblBox()); await until(function () { var d = q('.pnb-card-fields', cards()[0]); return !!d && d.classList.contains('is-nolabels'); }, 3000); await sleep(150);
    c0 = cards()[0]; dl = q('.pnb-card-fields', c0); dds = qa(':scope > dd', dl); dt0 = q(':scope > dt', dl);
    var dlr = dl.getBoundingClientRect(), d0r = dds[0].getBoundingClientRect(), mo = mine();
    R.info.off = { cls: dl.className, dtW: dt0 && dt0.getBoundingClientRect().width, title: dds[0].getAttribute('title'), dtText: text(dt0), dlL: dlr.left, ddL: d0r.left, mine: mo };
    R.chk.labelsOff = dl.classList.contains('is-nolabels') && !!dt0 && dt0.getBoundingClientRect().width <= 1 && text(dt0).length > 0 && dds[0].getAttribute('title') === text(dt0)
      && Math.abs(d0r.left - dlr.left) < 2 && !!mo && mo.nolabels === 1 && mo.fields.length === 10;
    // the box follows the setup: Use the report's (the report shows labels) checks it and draws the labels; off again
    cbtn('pnb-ccfg-reset').click(); await sleep(250);
    var back = q('.pnb-card-fields', cards()[0]);
    R.info.kept = { box: lblBox() && lblBox().checked, cls: back && back.className, mine: mine() };
    R.chk.labelsKept = !!lblBox() && lblBox().checked === true && !!back && !back.classList.contains('is-nolabels') && !mine();
    flip(lblBox()); await until(function () { var d = q('.pnb-card-fields', cards()[0]); return !!d && d.classList.contains('is-nolabels'); }, 3000); await sleep(150);
    // the report's default carries it: (cfix) an editor's Save writes the cards shown
    var b = bsoCards(); R.info.bso = b;
    R.chk.labelsDefault = !!b && b.nolabels === 1 && same(b.fields.slice().sort(), TEN.slice().sort());   // (the window lists the fields in the columns' order)
    C().closeConfig(); await sleep(100);
    // Extra large: two columns of values (the first value at the list's left, the right half's beside it on its row)
    C().setSize('xl'); await until(function () { return host().classList.contains('is-xl') && !!q('#pnbCardsHost .pnb-card-fields.is-2col.is-nolabels'); }, 4000); await sleep(150);
    var sdl = q('#pnbCardsHost .pnb-card-fields.is-2col.is-nolabels'), sdd = sdl ? qa(':scope > dd', sdl) : [], half = sdd.filter(function (d) { return d.classList.contains('is-cf2'); })[0];
    var sr = sdl ? sdl.getBoundingClientRect() : null, a0 = sdd[0] ? sdd[0].getBoundingClientRect() : null, h0 = half ? half.getBoundingClientRect() : null;
    R.info.split = { n: qa('#pnbCardsHost .pnb-card-fields.is-2col').length, sp: C().split(), a0: a0 && [a0.left, a0.top], h0: h0 && [h0.left, h0.top], dl: sr && [sr.left, sr.width] };
    R.chk.splitNoLabels = !!half && Math.abs(a0.left - sr.left) < 2 && h0.left >= sr.left + sr.width / 2 - 8 && Math.abs(h0.top - a0.top) < 2;
    // the details window names every column
    C().openDetails(cards()[0]); await until(detOpen, 3000); await sleep(150);
    var ddt = qa('#pnbCardDetails .pnb-cdet-fields dt');
    R.info = Object.assign({ det: { open: detOpen(), n: ddt.length, ws: ddt.slice(0, 3).map(function (d) { return Math.round(d.getBoundingClientRect().width); }), all: qa('#pnbCardDetails dt').length, dls: qa('#pnbCardDetails dl').map(function (d) { return d.className; }) } }, R.info);   // (first: the info line is cut at 900)
    R.chk.detailsLabels = detOpen() && ddt.length === 11 && ddt.every(function (d) { return d.getBoundingClientRect().width > 10; });   // (the six shown columns besides the title, each named; cfix: and the card's five hidden fields)
    C().closeDetails(); await sleep(100);
    // labels on again
    C().openConfig(); await until(cfgShown, 3000); flip(lblBox()); await sleep(250);
    var dl2 = q('.pnb-card-fields', cards()[0]), m2 = mine();
    R.chk.labelsOn = !!dl2 && !dl2.classList.contains('is-nolabels') && !!m2 && !('nolabels' in m2);
    C().closeConfig();
  };
  // (round R) a fresh visit with a kept labels-off setup (seeded): the cards drawn without labels, the window opening
  // with Show field labels unchecked
  S.cfieldsB = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(150);
    var d = q('.pnb-card-fields', cards()[0]);
    R.chk.seededNoLabels = !!d && d.classList.contains('is-nolabels') && !!mine() && mine().nolabels === 1;
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    R.info.seed = { cls: d && d.className, mine: mine(), box: lblBox() && lblBox().checked };
    R.chk.seededBox = !!lblBox() && lblBox().checked === false;
    C().closeConfig();
  };
  // (round S) the board: lanes side by side, one per outer group (its name, its count, its cards in one column);
  // the switch and the chip; Board by; the keys across lanes; the details window across lanes; a lane folds; a lane's
  // menu; Board by another column; leaving keeps a grouping the board did not make. From flat cards: the guess (the pill's
  // column), entering groups by it (kept), leaving ungroups, entering again, an ungroup elsewhere goes back to Cards.
  // A kept board on a visit groups the flat report by its column.
  function lanes() { return qa('#pnbCardsHost .pnb-cards-lane'); }
  function laneCards(l) { return qa('.pnb-card', l); }
  function topGroups() { return qa('#groupedResultsContainer > .group-wrapper').filter(function (w) { return !w.classList.contains('group-grand-total') && w.style.display !== 'none' && !w.classList.contains('search-hidden'); }); }
  function grpOn() { return document.body.classList.contains('group-mode-active'); }
  function grpLeafRows(w) {
    var ls = w.classList.contains('group-leaf') ? [w] : qa('.group-wrapper.group-leaf', w), n = 0;
    ls.forEach(function (x) { n += qa(':scope > .group-content > table > tbody > tr', x).filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length; });
    return n;
  }
  function laneName(l) { return text(q('.pnb-cards-grpname', l)); }
  // ---- (bdlay, 2026-10-31, the user) the board is the grouping's third LAYOUT (Configure Grouping > Layout: Board) ----
  function layoutNow() { var G = window.Penumbra && window.Penumbra.groupLayoutHost; return G ? G.get() : null; }
  function hmClick(a) { var it = menu() ? q('.pnb-hm-item[data-act="' + a + '"]', menu()) : null; if (it) it.click(); return !!it; }
  // (the harness) the help the Group dialog's opening loads: a page of help here - a missing help_content.php is read
  // by main.js as a signed-out session, which closes every dialog (the real page's server answers it)
  function helpStub() {
    var J = window.jQuery, og = J.get; if (og.__pnbStub) return;
    J.get = function (u, cb) { if (u === 'help_content.php') { if (typeof cb === 'function') setTimeout(function () { cb('<div id="searchHelpLightbox"></div>'); }, 0); return J.Deferred().resolve().promise(); } return og.apply(this, arguments); };
    J.get.__pnbStub = 1;
  }
  S.gboard = async function () {
    // a report SAVED grouped by H_GROUP as a Board (st.groupLayout), the viewer with no Table / Cards pick of their own
    await until(function () { return on() && lanes().length > 0; }, 10000); await sleep(200);
    var L = lanes(), T = topGroups(), b = C().board();
    R.info.board = { lanes: L.length, tops: T.length, b: b, layout: layoutNow(), view: C().view(), names: L.slice(0, 4).map(laneName) };
    // (the picture) a board wider than the window scrolls in itself, never the page (nor squeezes what is beside it)
    var bd = q('.pnb-cards-board'); R.info.widths = bd ? { doc: document.documentElement.scrollWidth, vw: window.innerWidth, sw: bd.scrollWidth, cw: bd.clientWidth } : null;
    R.chk.noPageScroll = !!bd && document.documentElement.scrollWidth <= window.innerWidth + 2 && bd.scrollWidth > bd.clientWidth + 50;
    // (bdlay3, the user: the page still scrolled under a board) the board reaches down to the status bar and the page itself
    // does not scroll (boardFit runs again 400 ms after a draw)
    await sleep(450);
    var de = document.documentElement, sbar = q('#pnbStatusBar'), sbr = sbar ? sbar.getBoundingClientRect() : null, bdn = q('.pnb-cards-board'), bdr = bdn.getBoundingClientRect();
    R.info.fit = { sh: de.scrollHeight, ch: de.clientHeight, board: Math.round(bdr.bottom), bar: sbr && Math.round(sbr.top), sbH: bdn.offsetHeight - bdn.clientHeight, h: host().style.getPropertyValue('--pnb-board-h'), padB: getComputedStyle(host()).paddingBottom };
    R.chk.pageFits = de.scrollHeight <= de.clientHeight + 1;
    var hr = host().getBoundingClientRect(); R.info.fit.under = Math.round(hr.bottom - bdr.bottom);
    R.chk.noRoomUnder = Math.abs(hr.bottom - bdr.bottom) <= 1;   // the host keeps no room under the board (the body's padding is the status bar's)
    // (bdlay3, the user) no Cards chip on a board: the grouping chip's card has the card size; the cards' Sort list is off
    var goneOnBoard = !!q('#sbCardsSeg') && getComputedStyle(q('#sbCardsSeg')).display === 'none', sortBoard = C().canSort();
    R.chk.boardShown = b.on && b.layout === true && layoutNow() === 'board' && host().classList.contains('is-board') && L.length === T.length && L.length >= 2
      && L.every(function (l, i) { return laneName(l) === text(q(':scope > .group-header .group-name', T[i])); });
    var r0 = L[0].getBoundingClientRect(), r1 = L[1].getBoundingClientRect();
    R.chk.lanesSideBySide = r1.left >= r0.right - 1 && Math.abs(r1.top - r0.top) < 2 && r0.width > 150;
    R.chk.laneCards = L.every(function (l, i) { return laneCards(l).length === grpLeafRows(T[i]); }) && cards().length === L.reduce(function (n, l) { return n + laneCards(l).length; }, 0);
    var c0 = laneCards(L[0]), a = c0[0].getBoundingClientRect(), bb = c0[1] ? c0[1].getBoundingClientRect() : null;
    R.chk.oneColumn = !!bb && bb.top >= a.bottom - 1 && Math.abs(bb.left - a.left) < 2;
    // (the picture) a lane's cards keep their height: none cut, the title and the fields inside the card
    await sleep(200);
    var whole = c0.slice(0, 8).map(function (c) { var t = q('.pnb-card-title', c), f = q('.pnb-card-fields', c), cr = c.getBoundingClientRect(), fr = f ? f.getBoundingClientRect() : null; return { cut: c.classList.contains('is-clipped'), h: Math.round(cr.height), inside: !!fr && fr.bottom <= cr.bottom + 1 && !!t && t.getBoundingClientRect().height > 8 }; });
    R.info.whole = whole.slice(0, 3);
    R.chk.cardsWhole = whole.length > 1 && whole.every(function (w) { return !w.cut && w.inside && w.h > 60; });
    // the switch: Table / Cards, no third view and no Board by; on a board Cards is selected, Table greyed with its
    // reason - a click on it, or the switch's arrows, change nothing (no table, no pick written)
    var ot = opt('table'), oc = opt('cards');
    R.chk.switchTwo = qa('#pnbCardsSwitch .pnb-cseg-opt').length === 2 && !opt('board') && !q('#sbCardsBoardRow') && !q('#pnbCardsBoardBy');
    R.chk.chipBoard = text(q('#sbCardsChip')) === 'Cards' && !!oc && oc.classList.contains('is-selected') && oc.getAttribute('aria-checked') === 'true';
    var grey = !!ot && ot.classList.contains('is-off') && ot.getAttribute('aria-disabled') === 'true' && /Stacked or List/.test(ot.title || '') && ot.getAttribute('aria-checked') === 'false';
    if (ot) ot.click(); await sleep(350);
    if (oc) { oc.focus(); key(oc, 'ArrowLeft'); await sleep(250); }
    R.info.grey = { grey: grey, title: ot && ot.title, b: C().board(), view: C().view(), pref: prefs().lrfix || null };
    R.chk.tableGreyed = grey && C().board().on && on() && lanes().length === L.length && !('view' in (prefs().lrfix || {}));
    // a card's own menu on a board: its way out is the grouping's layout (Switch to Stacked view), never Show as table
    rclick(q('.pnb-card-title', c0[0])); await sleep(100);
    var cm = acts(); R.info.cardActs = cm;
    // (2026-11-24, menugaps 4; the user: "Do all five") the grouped view's own list, as every grouped menu has it: Switch to
    // Stacked view and the rest ONCE each (the card's own Show as table went: it doubled Switch to Stacked view)
    var once = function (a) { return cm.filter(function (x) { return x === a; }).length === 1; };
    R.chk.cardMenu = once('gStacked') && once('ungroup') && cm.indexOf('cardsStacked') < 0 && cm.indexOf('cardsTable') < 0 && cm.indexOf('cardsBoard') < 0;
    var cst = menu() ? q('.pnb-hm-item[data-act="gStacked"] .pnb-hm-label', menu()) : null;
    R.chk.cardTableWord = !!cst && cst.textContent === 'Switch to Stacked view';
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // the keys: down the lane, across to the next lane (the same place), back, up
    c0 = laneCards(lanes()[0]);
    c0[0].focus(); keyOn(c0[0], 'ArrowDown'); await sleep(60); var k1 = document.activeElement === c0[1];
    keyOn(document.activeElement, 'ArrowRight'); await sleep(60); var c1 = laneCards(lanes()[1]), k2 = c1.indexOf(document.activeElement) === Math.min(1, c1.length - 1);
    keyOn(document.activeElement, 'ArrowLeft'); await sleep(60); var k3 = document.activeElement === c0[Math.min(1, c0.length - 1)];
    keyOn(document.activeElement, 'ArrowUp'); await sleep(60); var k4 = document.activeElement === c0[0];
    R.info.keys = [k1, k2, k3, k4];
    R.chk.keysLanes = k1 && k2 && k3 && k4;
    // the details window: Next from a lane's last card is the next lane's first
    var last0 = c0[c0.length - 1], first1 = c1[0];
    C().openDetails(last0); await until(detOpen, 3000); await sleep(120);
    var dt0 = detTitle(); q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(250);
    R.info.det = { t0: dt0, now: detTitle(), want: text(q('.pnb-card-title', first1)) };
    R.chk.detailsAcross = dt0 === text(q('.pnb-card-title', last0)) && detTitle() === text(q('.pnb-card-title', first1));
    C().closeDetails(); await sleep(100);
    // (bdlay2, the user) the board scrolled sideways keeps its place as a lane folds and opens
    var bd1 = q('.pnb-cards-board'); bd1.scrollLeft = 80; await sleep(80); var sx0 = bd1.scrollLeft;
    // a lane folds (a narrow strip, its group closed, no cards) and opens again
    q('.pnb-cards-grptoggle', lanes()[0]).click(); await until(function () { var l = lanes()[0]; return !!l && l.classList.contains('is-closed'); }, 3000); await sleep(150);
    var lc = lanes()[0], fold = lc.classList.contains('is-closed') && lc.getBoundingClientRect().width < 60 && !T[0].classList.contains('open') && laneCards(lc).length === 0;
    var sx1 = q('.pnb-cards-board').scrollLeft;
    q('.pnb-cards-grptoggle', lc).click(); await until(function () { var l = lanes()[0]; return !!l && !l.classList.contains('is-closed'); }, 3000); await sleep(150);
    R.chk.laneFold = fold && laneCards(lanes()[0]).length === c0.length;
    var sx2 = q('.pnb-cards-board').scrollLeft;
    R.info.scroll = { sx0: sx0, sx1: sx1, sx2: sx2 };
    R.chk.keepsScroll = sx0 >= 60 && Math.abs(sx1 - sx0) < 2 && Math.abs(sx2 - sx0) < 2;
    // (lanehd, the user) the lane's WHOLE head folds it, as a stacked band's header: its count, then the head's empty right end
    var lhA = q('.pnb-cards-lanehead', lanes()[0]), lhCnt = q('.pnb-cards-lanecount', lhA);
    if (lhCnt) lhCnt.click();
    var lhF1 = !!lhCnt && await until(function () { var l = lanes()[0]; return !!l && l.classList.contains('is-closed'); }, 2000); await sleep(150);
    if (lhF1) q('.pnb-cards-grptoggle', lanes()[0]).click();
    var lhO1 = lhF1 && await until(function () { var l = lanes()[0]; return !!l && !l.classList.contains('is-closed'); }, 2000); await sleep(150);
    var lhB = q('.pnb-cards-lanehead', lanes()[0]), lhR = lhB.getBoundingClientRect(), lhEnd = document.elementFromPoint(lhR.right - 3, lhR.top + lhR.height / 2);
    if (lhEnd === lhB) lhB.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: lhR.right - 3, clientY: lhR.top + lhR.height / 2 }));
    var lhF2 = lhEnd === lhB && await until(function () { var l = lanes()[0]; return !!l && l.classList.contains('is-closed'); }, 2000); await sleep(150);
    if (lhF2) q('.pnb-cards-grptoggle', lanes()[0]).click();
    await until(function () { var l = lanes()[0]; return !!l && !l.classList.contains('is-closed'); }, 2000); await sleep(150);
    R.info = Object.assign({ laneHead: { cnt: !!lhCnt, f1: lhF1, o1: lhO1, endIsHead: lhEnd === lhB, f2: lhF2, cursor: getComputedStyle(q('.pnb-cards-lanehead', lanes()[0])).cursor } }, R.info);   // (first: a failure shows it inside the 900-character info)
    R.chk.laneHeadFolds = lhF1 && lhO1 && lhF2 && getComputedStyle(q('.pnb-cards-lanehead', lanes()[0])).cursor === 'pointer' && laneCards(lanes()[0]).length === c0.length;
    // (bdlay2, the user) Sort groups (the group menu's, the grouping chip's: the wrappers moved in place): the lanes follow,
    // the board where it was scrolled
    var before = lanes().map(laneName), bd2 = q('.pnb-cards-board'); bd2.scrollLeft = 60; await sleep(60);
    var gmenu = window.Penumbra.groupMenu; gmenu.sort('label', 'desc');
    await until(function () { var l = lanes(); return l.length > 0 && laneName(l[0]) !== before[0]; }, 4000); await sleep(200);
    var after = lanes().map(laneName), dom = topGroups().map(function (w) { return text(q(':scope > .group-header .group-name', w)); });
    R.info.sort = { before: before, after: after, dom: dom, sx: q('.pnb-cards-board').scrollLeft };
    R.chk.sortFollows = after.length === before.length && same(after, dom) && after[0] !== before[0] && Math.abs(q('.pnb-cards-board').scrollLeft - 60) < 2;
    gmenu.sort('label', 'asc'); await until(function () { return laneName(lanes()[0]) === before[0]; }, 4000); await sleep(150);
    // a lane's heading: the group's menu - Switch to Stacked view (List too where it is drawn), never Board again
    rclick(q('.pnb-cards-grptoggle', lanes()[0])); await sleep(100);
    var lm = menu(), la = acts(); R.info.laneActs = la;
    var laneLabs = qa('.pnb-hm-item', lm).map(function (x) { return text(x) || ''; });   // (bdlay3, the user: Switch to Stacked view twice)
    var laneOnce = la.filter(function (a) { return a === 'gStacked'; }).length === 1 && la.indexOf('cardsStacked') < 0 && laneLabs.filter(function (s) { return /^Switch to Stacked view/.test(s); }).length === 1;
    R.chk.laneMenu = !!lm && text(q('.pnb-hm-name', lm)) === laneName(lanes()[0]) && la.indexOf('gToggle') >= 0 && la.indexOf('gStacked') >= 0 && la.indexOf('gBoard') < 0;
    R.chk.laneClear = la.length > 3 && la.indexOf('clearPrefs') === la.length - 1;   // (2026-11-03, menufix) Clear all last, as every menu
    // Switch to Stacked view: the grouping stays, the viewer's own pick comes back - the table (they chose none)
    var left = hmClick('gStacked'); await until(function () { return !C().board().on && !on(); }, 4000); await sleep(300);
    R.info.leave = { left: left, layout: layoutNow(), on: on(), grp: grpOn(), view: C().view(), tops: topGroups().length };
    R.chk.leaveToTable = left && grpOn() && layoutNow() === 'stacked' && !on() && !host().classList.contains('is-board') && !document.body.classList.contains('pnb-board-on') && vis(q('#groupedResultsContainer')) && topGroups().length === T.length;
    // (cfb8, the user: not worth a menu slot) the grouped table's own menus offer no Show as a board (Quick actions has it)
    var cell = qa('#groupedResultsContainer .group-content td').filter(function (x) { return vis(x) && text(x); })[1];
    rclick(cell); await sleep(120);
    var tm = acts(); R.info.tableActs = tm;
    R.chk.tableMenuNoBoard = tm.length > 0 && tm.indexOf('showBoard') < 0;
    if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    // Cards over the Stacked grouping: bands of cards, whose menu offers Switch to Board view - the board again
    if (oc) oc.click(); await until(function () { return on() && qa('#groupedResultsContainer .pnb-cards-inband').length > 0; }, 4000); await sleep(200);
    rclick(tog(0)); await sleep(120);
    var ba = acts(); R.info.bandActs = ba;
    var bandOnce = ba.indexOf('gBoard') >= 0 && ba.indexOf('cardsBoard') < 0 && ba.indexOf('cardsStacked') < 0;   // (bdlay3)
    var sortStacked = C().canSort(), segBack = vis(q('#sbCardsSeg')) && text(q('#sbCardsChip')) === 'Cards';
    var toB = ba.indexOf('gBoard') >= 0 && hmClick('gBoard');
    await until(function () { return C().board().on && lanes().length > 0; }, 5000); await sleep(250);
    R.chk.backToBoard = toB && C().board().on && layoutNow() === 'board' && lanes().length === topGroups().length && (prefs().lrfix || {}).view === 'cards';
    var goneAgain = getComputedStyle(q('#sbCardsSeg')).display === 'none';
    R.info.chip = { goneOnBoard: goneOnBoard, segBack: segBack, goneAgain: goneAgain, sortBoard: sortBoard, sortStacked: sortStacked, bandOnce: bandOnce, laneOnce: laneOnce };
    R.chk.chipGone = goneOnBoard && segBack && goneAgain;
    R.chk.bandMenuOnce = laneOnce && bandOnce;
    // saved with the report as a List is (the state a Save writes); a view link carries it and says so
    var st = (window.__HC && window.__HC.bso) ? window.__HC.bso() : null;
    R.info.saved = st ? { groupLayout: st.groupLayout, groupBy: st.groupBy } : null;
    R.chk.savedLayout = !!st && st.groupLayout === 'board' && /H_GROUP/.test(String(st.groupBy || ''));
    var vb = window.PenumbraViewLink.build(), vd = window.PenumbraViewLink.decode(vb.token), said = window.PenumbraViewLink.describe(vb) || [];
    R.info.token = vb.token; R.info.link = { m: vd && vd.m, g: vd && vd.g, said: said };
    R.chk.linkBoard = !!vd && vd.m === 'group' && !!vd.g && vd.g.layout === 'board' && said.some(function (x) { return /\(Board\)/.test(x); });
    // (bdlay2, the user) the grouping chip's popover: one line with the three layouts, Board marked; Configure grouping... and
    // Ungroup half and half; a pick there switches the layout in place
    window.jQuery('#sbGroup').trigger('click'); await sleep(250);
    var lays = qa('#sbGrpLayouts .sb-grp-lay'), on1 = q('#sbGrpLayouts .sb-grp-lay-on');
    R.info.pop = { shown: vis(q('#sbGrpLayouts')), lays: lays.map(function (b) { return b.getAttribute('data-layout') + (b.disabled ? ':off' : ''); }), on: on1 && on1.getAttribute('data-layout') };
    R.chk.grpPopLayouts = vis(q('#sbGrpLayouts')) && same(lays.map(function (b) { return b.getAttribute('data-layout'); }), ['stacked', 'list', 'board'])
      && !!on1 && on1.getAttribute('data-layout') === 'board' && on1.getAttribute('aria-pressed') === 'true' && Math.abs(lays[0].getBoundingClientRect().top - lays[2].getBoundingClientRect().top) < 2;
    var acr = q('#sbGroupPop .sb-grp-actions'), cfb = q('#sbGrpConfigure'), ugb = q('#sbGrpUngroup');
    var ar = acr ? acr.getBoundingClientRect() : null, cr = cfb ? cfb.getBoundingClientRect() : null, ur = ugb ? ugb.getBoundingClientRect() : null;
    R.info.popActs = (ar && cr && ur) ? { row: Math.round(ar.width), cfg: Math.round(cr.width), ung: Math.round(ur.width), padR: Math.round(ar.right - ur.right) } : null;
    R.chk.grpPopActions = !!(ar && cr && ur) && vis(ugb) && Math.abs(cr.width - ur.width) < 2 && Math.abs(cr.top - ur.top) < 2 && ar.right - ur.right < 2 && cr.left - ar.left < 2;
    // (bdlay3, the user) the grouping chip's card carries the card size on a board: under the Layout line, the size now; a
    // pick there sets it (the Cards card's own list follows); off on Stacked, back on the board
    var szr = q('#sbGrpSizeRow'), szs = q('#sbGrpCardSize'), sz0 = C().size();
    var szShown = vis(szr) && !!szs && szs.value === sz0 && szr.getBoundingClientRect().top >= q('#sbGrpLayouts').getBoundingClientRect().bottom - 1;
    if (szs) { szs.value = 'large'; szs.dispatchEvent(new Event('change', { bubbles: true })); }
    await until(function () { return C().size() === 'large'; }, 3000); await sleep(250);
    var szSet = C().size() === 'large' && host().classList.contains('is-large') && q('#pnbCardsSize').value === 'large' && !!szr && szr.style.display === '';
    if (szs) { szs.value = sz0; szs.dispatchEvent(new Event('change', { bubbles: true })); } await until(function () { return C().size() === sz0; }, 3000); await sleep(200);
    var lst = q('#sbGrpLayouts .sb-grp-lay[data-layout="stacked"]');
    if (lst) lst.click(); await until(function () { return !C().board().on; }, 4000); await sleep(200);
    var wasStacked = layoutNow() === 'stacked' && !C().board().on && !!q('#sbGrpLayouts .sb-grp-lay-on[data-layout="stacked"]');
    var szGone = !!szr && szr.style.display === 'none';
    var lbd = q('#sbGrpLayouts .sb-grp-lay[data-layout="board"]');
    if (lbd) lbd.click(); await until(function () { return C().board().on && lanes().length > 0; }, 4000); await sleep(200);
    R.chk.grpPopSwitch = wasStacked && layoutNow() === 'board' && C().board().on && !!q('#sbGrpLayouts .sb-grp-lay-on[data-layout="board"]');
    var szBack = !!szr && szr.style.display === '' && !!szs && szs.value === C().size();
    R.info.grpSize = { sz0: sz0, shown: szShown, set: szSet, gone: szGone, back: szBack };
    R.chk.grpSize = szShown && szSet && szGone && szBack;
    window.jQuery('#sbGroup').trigger('click'); await sleep(100);   // (the popover closed again)
    // (bdlay3) Quick actions' Sort the cards on a board: nothing to open (no Cards chip), the Cards card stays shut
    var openBoard = C().openSort(), cardOpened = q('#sbCardsSeg').classList.contains('sb-open');
    if (cardOpened) q('#sbCardsOpen').click();
    await sleep(80);
    R.info.sort = { board: sortBoard, stacked: sortStacked, open: openBoard, opened: cardOpened };
    R.chk.sortOff = sortBoard === false && sortStacked === true && openBoard === false && !cardOpened;
    if (P.get('shot')) { var cp = q('#sbCardsPop'); if (cp) cp.style.setProperty('display', 'none', 'important'); window.scrollTo(0, 0); await sleep(300); }   // (the picture: the lanes)
  };
  S.gboardvl = async function () {
    // gboard's link (its token): the report opens as a Board from the link alone (its own saved layout is Stacked)
    await until(function () { return on() && lanes().length > 0; }, 10000); await sleep(200);
    R.info.vl = { b: C().board(), layout: layoutNow(), active: window.PenumbraViewLink.active(), lanes: lanes().length, tops: topGroups().length };
    R.chk.bootsBoard = window.PenumbraViewLink.active() && C().board().on && layoutNow() === 'board' && lanes().length === topGroups().length && lanes().length >= 2;
  };
  // (bandrest, 2026-12-25) a Board of groups with a sum: each lane's heading says its band's summary, the share apart from the
  // figure ("Sum of H_AMT: 7,964.31 \u00b7 34.2% of total"); the band's whole text ran the two together. laneSums writes it the same way
  S.gboardagg = async function () {
    await until(function () { return on() && lanes().length > 0; }, 10000); await sleep(400);
    function bandWords(w) {
      var g = q(':scope > .group-header > .group-agg-summary', w), l = g && q('.group-agg-label', g), v = g && q('.group-agg-value', g), s = g && q('.group-agg-share', g);
      return v ? text(l) + ' ' + text(v) + (s ? ' \u00b7 ' + text(s) : '') : null;
    }
    function laneWords() { return lanes().map(function (l) { return text(q('.pnb-cards-lanehead .pnb-cards-grpagg', l)); }); }
    var want = topGroups().map(bandWords), got = laneWords();
    R.info.agg = { want: want, got: got };
    var said = want.length === 3 && want.every(function (t) { return /^Sum of H_AMT: \$?[\d,]+\.[\d]{2} \u00b7 [\d.]+% of total$/.test(t || ''); });
    R.chk.laneShare = said && lanes().length === 3 && JSON.stringify(got) === JSON.stringify(want);
    // the summaries worked out again under the Board as drawn (a value set, a tick): the headings' copies, written over
    qa('#pnbCardsHost .pnb-cards-lanehead .pnb-cards-grpagg').forEach(function (e) { e.textContent = 'old'; });
    C().laneSums(); await sleep(60);
    R.info.agg.sync = laneWords();
    R.chk.laneShareSync = said && JSON.stringify(laneWords()) === JSON.stringify(want);
  };
  S.gboardfew = async function () {
    // (bdlay2, the user) a short board (V_STATUS: three lanes, every one fits): a folded lane keeps its width, its name across the top
    await until(function () { return on() && lanes().length > 0; }, 10000); await sleep(250);
    var L = lanes(), w0 = L[0].getBoundingClientRect().width;
    q('.pnb-cards-grptoggle', L[0]).click(); await until(function () { var l = lanes()[0]; return !!l && l.classList.contains('is-closed'); }, 3000); await sleep(200);
    var lc = lanes()[0], hd = q('.pnb-cards-lanehead', lc), wr = lc.getBoundingClientRect(), bd = q('.pnb-cards-board');
    R.info.few = { lanes: L.length, w0: Math.round(w0), w1: Math.round(wr.width), h1: Math.round(wr.height), wm: hd ? getComputedStyle(hd).writingMode : null, roomy: !!bd && bd.classList.contains('is-roomy') };
    R.chk.foldWide = L.length === 3 && !!bd && bd.classList.contains('is-roomy') && Math.abs(wr.width - w0) < 2 && !!hd && getComputedStyle(hd).writingMode === 'horizontal-tb' && laneCards(lc).length === 0 && wr.height < 80;
  };
  S.gboardbig = async function () {
    // (bdlay2, the user: Expand all left the far lanes empty) 2,500 rows in six lanes: each lane draws its own share of the
    // step, a lane with more its own Show more (none for the step); one lane's adds to that lane alone; Find's match past a
    // lane's share is drawn; Collapse all then Expand all fills every lane again
    await until(function () { return on() && lanes().length > 0; }, 20000); await sleep(400);
    function counts() { return lanes().map(function (l) { return laneCards(l).length; }); }
    function groupTrs(w) { var ls = w.classList.contains('group-leaf') ? [w] : qa('.group-wrapper.group-leaf', w), out = []; ls.forEach(function (x) { out = out.concat(qa(':scope > .group-content > table > tbody > tr', x).filter(function (tr) { return !tr.classList.contains('search-hidden'); })); }); return out; }
    var L = lanes(), n0 = counts(), opened = L.filter(function (l) { return !l.classList.contains('is-closed'); }).length;
    var share = Math.max(25, Math.ceil(1000 / Math.max(1, opened))), sizes = topGroups().map(grpLeafRows);
    R.info.big = { lanes: L.length, opened: opened, counts: n0, share: share, sizes: sizes };
    R.chk.lanesFilled = L.length >= 5 && opened === L.length && n0.every(function (n, i) { return n > 0 && n === Math.min(share, sizes[i]); });
    var btns = qa('#pnbCardsHost .pnb-cards-lane .pnb-cards-lanemore .pnb-cards-morebtn'), stepBtn = q('#pnbCardsHost > .pnb-cards-more');
    R.chk.laneMore = btns.length > 0 && btns.length === sizes.filter(function (s) { return s > share; }).length && !stepBtn;
    // (bdlay3, the user: the Show more row said nothing of how many) each lane's row: the cards drawn of the lane's own
    function laneTxt(i) { var m = q('.pnb-cards-lanemore .pnb-cards-moretxt', lanes()[i]); return m ? text(m) : null; }
    function cntWant(i, n) { return n.toLocaleString() + ' of ' + sizes[i].toLocaleString() + ' cards drawn'; }
    var cnt0 = qa('#pnbCardsHost .pnb-cards-lanemore .pnb-cards-moretxt').length === btns.length && lanes().every(function (l, i) { return !q('.pnb-cards-lanemore', l) || laneTxt(i) === cntWant(i, n0[i]); });
    var b1 = q('.pnb-cards-lanemore .pnb-cards-morebtn', lanes()[1]);
    if (b1) b1.click(); await until(function () { return counts()[1] > n0[1]; }, 4000); await sleep(200);
    var n1 = counts(); R.info.more = n1;
    R.chk.laneMoreAdds = !!b1 && n1[1] === Math.min(n0[1] + share, sizes[1]) && n1.every(function (n, i) { return i === 1 || n === n0[i]; });
    R.info.laneTxt = [laneTxt(0), laneTxt(1), laneTxt(2)];
    R.chk.laneCount = cnt0 && sizes[1] > n1[1] && laneTxt(1) === cntWant(1, n1[1]);
    var deep = groupTrs(topGroups()[2])[share + 5], di = deep ? rowIdx(deep) : -1;
    if (deep) { C().findMirror.reveal(deep); C().redraw(); await sleep(300); }
    R.info.find = { di: di, drawn: di >= 0 && !!q('#pnbCardsHost .pnb-card[data-row="' + di + '"]') };
    R.chk.findDraws = di >= 0 && !!q('#pnbCardsHost .pnb-card[data-row="' + di + '"]');
    q('#collapseAllGroups').click(); await until(function () { return lanes().every(function (l) { return l.classList.contains('is-closed'); }); }, 6000); await sleep(200);
    q('#expandAllGroups').click(); await until(function () { return lanes().every(function (l) { return !l.classList.contains('is-closed'); }); }, 6000); await sleep(500);
    var n2 = counts(); R.info.expand = n2;
    R.chk.expandAllFilled = n2.length === sizes.length && n2.every(function (n) { return n > 0; }) && n2.every(function (n, i) { return i === 1 || n >= Math.min(share, sizes[i]); });
  };
  // (cband) 2,500 rows in six Stacked bands: each open band draws its share of the step with its own Show more and count
  // at its foot (none for the step itself); one band's Show more adds to that band alone
  S.gbandbig = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .pnb-cards-inband').length > 0; }, 20000); await sleep(400);
    var leaves = qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !w.classList.contains('group-grand-total') && !w.classList.contains('search-hidden'); });
    function n(w) { return qa(':scope > .group-content > .pnb-cards-inband .pnb-card', w).length; }
    function size(w) { return qa(':scope > .group-content > table > tbody > tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length; }
    function footTxt(w) { var f = q(':scope > .group-content > .pnb-cards-bandmore .pnb-cards-moretxt', w); return f ? text(f) : null; }
    var share = Math.max(25, Math.ceil(1000 / Math.max(1, leaves.length))), n0 = leaves.map(n), sizes = leaves.map(size);
    var feet = leaves.map(function (w) { return q(':scope > .group-content > .pnb-cards-bandmore', w); });
    R.info.big = { leaves: leaves.length, share: share, n0: n0, sizes: sizes, foot0: leaves[0] ? footTxt(leaves[0]) : null };
    R.chk.bandShares = leaves.length >= 5 && n0.every(function (x, i) { return x === Math.min(share, sizes[i]); });
    R.chk.bandMore = feet.some(Boolean) && feet.every(function (f, i) { return (sizes[i] > share) === !!f; }) && !q('#pnbCardsHost > .pnb-cards-more')
      && leaves.every(function (w, i) { return !feet[i] || footTxt(w) === n0[i].toLocaleString() + ' of ' + sizes[i].toLocaleString() + ' cards drawn'; });
    var i1 = sizes.findIndex(function (s) { return s > share; }), b1 = i1 >= 0 ? q(':scope > .group-content > .pnb-cards-bandmore .pnb-cards-morebtn', leaves[i1]) : null;
    if (b1) b1.click(); await until(function () { return n(leaves[i1]) > n0[i1]; }, 5000); await sleep(200);
    var n1 = leaves.map(n); R.info.more = n1;
    R.chk.bandMoreAdds = !!b1 && n1[i1] === Math.min(n0[i1] + share, sizes[i1]) && n1.every(function (x, i) { return i === i1 || x === n0[i]; });
  };
  S.cboard = async function () {
    // a flat report shown as cards (the viewer's pick): the board never groups it by itself
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(150);
    R.info.guess = C().boardGuess();
    R.chk.guessPill = C().boardGuess() === 'H_GROUP';
    var flatN = cards().length;
    await sleep(500);
    R.info.flat = { grp: grpOn(), b: C().board(), layout: layoutNow(), offered: C().boardOffered ? C().boardOffered() : 'none', sw: !!opt('board') };
    R.chk.noAutoGroup = !grpOn() && !C().board().on && !opt('board') && !!C().boardOffered && C().boardOffered() === true;
    helpStub();
    // (cfb8, the user) no Show as a board in the card's menu; Show as a board (Quick actions: showBoard): Configure Grouping
    // opens - the guessed column picked, Board the layout - and nothing is grouped until Apply
    rclick(q('.pnb-card-title', cards()[0])); await sleep(100);
    var cba = acts(); R.info.cardActs = cba;
    R.chk.menuNoBoard = cba.length > 0 && cba.indexOf('cardsBoard') < 0 && cba.indexOf('showBoard') < 0;
    if (menu() && vis(menu())) { keyOn(document.activeElement, 'Escape'); await sleep(80); }
    var hasItem = true;
    C().showBoard();
    await until(function () { return vis(q('#groupingLightbox')) || grpOn(); }, 4000); await sleep(500);
    var sel = q('#groupingColumnSelector .pcs-selected'), radio = q('#groupLayoutRow input[name="groupLayoutChoice"][value="board"]'), lab = radio ? radio.closest('label') : null;
    R.info.dialog ={ item: hasItem, shown: vis(q('#groupingLightbox')), col: sel && sel.getAttribute('data-value'), radio: !!radio && radio.checked, field: q('#groupLayout') && q('#groupLayout').value, lab: lab ? lab.style.display : 'none', grp: grpOn() };
    R.chk.dialogOpens = hasItem && vis(q('#groupingLightbox')) && !!sel && sel.getAttribute('data-value') === 'H_GROUP' && !!radio && radio.checked
      && q('#groupLayout').value === 'board' && !!lab && lab.style.display !== 'none' && !grpOn();
    // Apply: grouped by it, as a Board (the person's choice)
    q('#confirmGroupingBtn').click();
    await until(function () { return C().board().on && lanes().length > 0; }, 8000); await sleep(300);
    R.info.apply = { b: C().board(), layout: layoutNow(), lanes: lanes().length, tops: topGroups().length };
    R.chk.applyMakesBoard = grpOn() && C().board().on && C().board().by === 'H_GROUP' && layoutNow() === 'board' && lanes().length === topGroups().length && lanes().length >= 2;
    // the grouping's own Ungroup: the layout goes with the grouping, the viewer's own pick (cards) stays
    q('#removeGroupingLink').click(); await until(function () { return !grpOn(); }, 4000); await sleep(500);
    R.info.flip = { view: C().view(), grp: grpOn(), b: C().board(), layout: layoutNow(), n: cards().length, flatN: flatN };
    R.chk.ungroupNoFlip = !grpOn() && !C().board().on && layoutNow() === 'stacked' && C().view() === 'cards' && on() && cards().length === flatN && !host().classList.contains('is-board');
  };
  S.cboardload = async function () {
    // round S kept a board as the viewer's VIEW (view: 'board', board: H_GROUP): it reads as cards now, and nothing is
    // grouped behind the viewer's back
    await until(function () { return on() && cards().length > 0; }, 10000); await sleep(600);
    var b = C().board(); R.info.load = { b: b, view: C().view(), grp: grpOn(), pref: prefs().lrfix || null };
    R.chk.loadAsCards = C().view() === 'cards' && on() && !grpOn() && !b.on && !host().classList.contains('is-board');
    // the next pick written drops round S's board key
    C().set('table'); await sleep(200); C().set('cards'); await sleep(250);
    var p = prefs().lrfix || {}; R.info.after = p;
    R.chk.oldKeyDropped = p.view === 'cards' && !('board' in p);
  };
  S.cboardrx = async function () {
    // a viewer the report keeps from grouping (body.restrict-grouping: its Group dialog is not theirs), cards on: the board
    // offers nothing that groups the view - round S's switch grouped it through Penumbra.groupByColumn, unchecked
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(150);
    document.body.classList.add('restrict-grouping'); await sleep(100);
    rclick(q('.pnb-card-title', cards()[0])); await sleep(100);
    var ca = acts(); if (menu()) keyOn(document.activeElement, 'Escape'); await sleep(80);
    R.info.rx = { acts: ca, offered: C().boardOffered ? C().boardOffered() : 'none', sw: !!opt('board') };
    R.chk.noBoardOffer = ca.indexOf('cardsBoard') < 0 && !opt('board') && !!C().boardOffered && C().boardOffered() === false;
    // every door tried (the switch's Board where there is one, else Show as a board): the view stays flat and no Group
    // dialog opens (the stub keeps one that did open on screen)
    helpStub();
    if (opt('board')) opt('board').click(); else if (C().showBoard) C().showBoard();
    await sleep(1200);
    R.info.after = { grp: grpOn(), dialog: vis(q('#groupingLightbox')), b: C().board() };
    R.chk.notGrouped = !grpOn() && !vis(q('#groupingLightbox'));
  };
  S.cdetrow = async function () {
    await until(function () { return on() && cards().length === 25; }, 8000);
    // a page turn takes the card away: the window closes (it never shows another row)
    q('.pnb-card-fields dt', cards()[0]).click(); await sleep(250);
    var before = detOpen() ? detTitle() : null;
    // the page turned as Find turns it (findHost.showRow, no click: a click outside the window closes it by itself)
    window.Penumbra.findHost.showRow(qa('#resultsTable > tbody > tr')[30]); await until(function () { return !detOpen(); }, 3000); await sleep(250);
    R.info.page = { open: detOpen(), before: before, title: detTitle(), page: text(q('#pageInfo')) };
    R.chk.pageCloses = !!before && !detOpen();
    // every row on one page: a sort moves the row, the window follows it
    setSel('rowsPerPageSelector', 'all'); await until(function () { return cards().length === 300; }, 8000); await sleep(200);
    var c3 = cards()[3], t3 = text(q('.pnb-card-title', c3)), r3 = c3.getAttribute('data-row');
    q('.pnb-card-fields dt', c3).click(); await sleep(250);
    var was = detOpen() && detTitle() === t3;
    HMk().sort(fth('V_AMOUNT'), 'desc'); await settled(); await sleep(200);
    var at = C().details().at, now = cards()[at];
    R.info.sort = { was: was, open: detOpen(), title: detTitle(), want: t3, at: at, row: now && now.getAttribute('data-row'), r3: r3, n: cards().length };
    R.chk.sortFollows = was && detOpen() && detTitle() === t3 && !!now && now.getAttribute('data-row') === r3 && at !== 3;
    C().closeDetails();
  };

  // (cprint) print as cards. A print's sheet is built on beforeprint (fired here, as the browser fires it); print media and
  // a real PDF come from run.py on the page's ask (window.__WANTMEDIA, window.__WANTPDF -> window.__PDFINFO)
  async function wantMedia(m) { window.__WANTMEDIA = m; await until(function () { return window.matchMedia('print').matches === (m === 'print'); }, 8000); await sleep(100); }
  async function wantPdf() { window.__PDFINFO = null; window.__WANTPDF = 1; await until(function () { return !!window.__PDFINFO; }, 90000); return window.__PDFINFO; }
  function sheet() { return q('#pnbCardsPrint'); }
  function pages() { return qa('#pnbCardsPrint .pnb-cp-page'); }
  function fire(t) { window.dispatchEvent(new Event(t)); }
  function pgTitle(p) { return p ? text(q('.pnb-card-title', p)) : null; }
  // window.print() stood in for: what the print would have shown (beforeprint, the sheet, afterprint)
  function stubPrint() {
    var seen = { calls: 0 }, real = window.print;
    window.print = function () { seen.calls++; fire('beforeprint'); var ps = pages(); seen.pages = ps.length; seen.first = pgTitle(ps[0]); seen.n = ps[0] ? text(q('.pnb-cp-n', ps[0])) : null; seen.foot = text(q('.pnb-cp-stamp', ps[0])) || ''; seen.title = document.title; fire('afterprint'); };
    seen.restore = function () { window.print = real; };
    return seen;
  }
  S.cprint = async function () {
    await until(function () { return on() && cards().length === 25; }, 8000); await sleep(200);
    var n = cards().length, rep = text(q('#mainReportTitle'));
    // the Download dialog's Print row: what a print is while cards show
    var note = q('#downloadActionsLightbox .pnb-cards-printnote');
    // (2026-11-15) the Download dialog's Print row and its cards note were removed (Ctrl+P prints the same): pin them gone
    R.chk.noteShown = !note && !q('#downloadActionsLightbox input[name="downloadFormat"][value="print"]');
    R.info.note = note ? text(note) : null;
    // a print (Ctrl+P, the Download dialog's Print): every card drawn, one page each, in their order
    fire('beforeprint');
    var ps = pages();
    R.chk.sheetBuilt = !!sheet() && sheet().parentNode === document.body && document.body.classList.contains('pnb-cprint') && ps.length === n;
    R.chk.order = ps.length === n && ps.every(function (p, i) { return pgTitle(p) === text(q('.pnb-card-title', cards()[i])); });
    var p3 = ps[3], tr3 = shownRows()[3], st3 = p3 ? text(q('.pnb-cp-stamp', p3)) : '';
    // (2026-12-06) the place and the total are the details window's since cprintn (d27152c): over every row on every page (300 here, 25 of them drawn),
    // and the foot says how many of them the printout has. They were over the cards drawn ("Card 4 of 25")
    R.chk.pageHead = !!p3 && text(q('.pnb-cp-n', p3)) === 'Card 4 of 300' && !!rep && text(q('.pnb-cp-rep', p3)) === rep && /^Printed /.test(st3) && /Data as of \S/.test(st3)
      && st3.indexOf('25 of 300 cards on this printout') > 0;
    // a page = the details window's content: every shown column with the row's values (never a hidden one), the header
    var pairs = p3 ? qa('.pnb-cdet-fields dt', p3).map(function (d) { return [text(d), text(d.nextElementSibling)]; }) : [], cols = qa('#tableHeader th[data-colname]').filter(function (t) { var n = t.getAttribute('data-colname'); return (t.style.display !== 'none' || n === 'H_TEXT') && n !== '#' && n.indexOf('__JOURNAL') !== 0; }).map(function (t) { return t.getAttribute('data-colname'); });   // (cfix) the card's hidden field (H_TEXT) too
    R.chk.pageFields = pairs.length > 0 && pairs.length === cols.length && pairs.every(function (pp, i) { return pp[0] === thName(cols[i]) && pp[1] === tdText(tr3, cols[i]); }) && !!p3 && text(q('.pnb-card-bigval', p3)) === tdText(tr3, 'H_AMT') && !!q('.pnb-card-pill', p3);
    R.info.page = { pairs: pairs.slice(0, 4), cols: cols, head: p3 ? text(q('.pnb-cp-head', p3)) : null, stamp: st3 };
    R.chk.noPath = !!p3 && !q('.pnb-cp-path', p3);
    // on paper: the sheet alone, a break after every page but the last, the upright named page, no buttons
    await wantMedia('print');
    var sh = sheet(), others = Array.prototype.filter.call(document.body.children, function (c) { return c !== sh && c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE' && getComputedStyle(c).display !== 'none'; });
    R.chk.paperAlone = !!sh && getComputedStyle(sh).display === 'block' && others.length === 0;
    R.info.others = others.slice(0, 5).map(function (c) { return c.tagName + '#' + c.id + '.' + c.className; });
    R.chk.pageBreaks = ps.length > 1 && ps.slice(0, -1).every(function (p) { return getComputedStyle(p).breakAfter === 'page'; }) && getComputedStyle(ps[ps.length - 1]).breakAfter !== 'page' && getComputedStyle(ps[0]).page === 'pnbcards';
    // white paper and dark text under a dark theme
    var dark = (window.__THEMES || []).filter(function (t) { return t.isDark && !t.legacy; })[0];
    if (dark) { applyTheme(dark); await sleep(120); }
    var ptt = ps[0] && q('.pnb-card-title', ps[0]), pdt = ps[0] && q('.pnb-cdet-fields dt', ps[0]);
    var rT = ptt ? ratio(fgOf(ptt), bgOf(ptt)) : 0, rD = pdt ? ratio(fgOf(pdt), bgOf(pdt)) : 0, pbg = ptt ? bgOf(ptt) : null;
    R.chk.paperColors = !!dark && rT >= 7 && rD >= 4.5 && !!pbg && pbg[0] > 250 && pbg[1] > 250 && pbg[2] > 250;
    R.info.paper = { theme: dark && dark.id, title: +rT.toFixed(2), label: +rD.toFixed(2), bg: pbg };
    applyTheme({ id: 'theme-default', isDark: false, modern: false });
    await wantMedia('screen');
    fire('afterprint');
    var gone = !sheet() && !document.body.classList.contains('pnb-cprint');
    // a real PDF of the page, the way a print goes: from the screen, Chrome's own beforeprint builds the sheet and its
    // afterprint takes it away - one page per card, upright
    var pdf = await wantPdf();
    R.info.pdf = pdf;
    R.chk.pdfPages = !!pdf && pdf.pages === n;
    R.chk.pdfPortrait = !!pdf && pdf.w > 0 && pdf.h > pdf.w;
    R.chk.afterRemoves = R.chk.sheetBuilt === true && gone && !sheet() && !document.body.classList.contains('pnb-cprint');
    // a beforeprint inside the print layout (Chrome's PDF path while the page is already on paper): the sheet stands - the
    // views' probes read the paper there, where a rebuild found no cards and printed the table
    fire('beforeprint'); await wantMedia('print');
    var pdf2 = await wantPdf();
    R.info.pdf2 = pdf2;
    R.chk.pdfKept = !!pdf2 && pdf2.pages === n && pdf2.h > pdf2.w;
    await wantMedia('screen'); fire('afterprint');
    // the details window: the Print icon beside the close prints that card alone, the document named for it while it prints
    var c2 = cards()[2]; q('.pnb-card-title', c2).click(); await sleep(250);
    var pb = q('#pnbCardDetails .pnb-cdet-print'), cl = q('#pnbCardDetails .pnb-cdet-close'), docT = document.title, dt2 = detOpen() ? detTitle() : null;
    R.chk.btnShape = !!pb && pb.parentNode === q('#pnbCardDetails .pnb-dlg-head') && pb.nextElementSibling === cl && pb.getAttribute('aria-label') === 'Print this card' && /Save as PDF/.test(pb.title || '') && vis(pb) && pb.getBoundingClientRect().width <= 40;
    var sp = stubPrint();
    if (pb) pb.click();
    sp.restore();
    R.info.btn = { seen: { calls: sp.calls, pages: sp.pages, first: sp.first, n: sp.n, foot: sp.foot, title: sp.title }, want: dt2, doc: docT };
    R.chk.btnPrintsOne = sp.calls === 1 && sp.pages === 1 && !!dt2 && sp.first === dt2 && sp.n === 'Card 3 of 300' && /^Printed /.test(sp.foot) && !/on this printout/.test(sp.foot);   // (2026-12-06, cprintn) one card asked for: none is missing
    R.chk.btnTitle = sp.calls === 1 && !!dt2 && sp.title === (rep ? rep + ' - ' : '') + dt2 && document.title === docT;
    R.chk.btnKeepsOpen = !!pb && sp.calls === 1 && detOpen() && !sheet() && detTitle() === dt2;
    // Ctrl+P in the window (the browser's beforeprint): that card alone
    fire('beforeprint'); var one = pages();
    R.chk.ctrlPOne = one.length === 1 && pgTitle(one[0]) === dt2;
    fire('afterprint');
    // Quick actions: Print the cards = every card even with the window open; Print this card = the window's
    sp = stubPrint(); if (C().print) C().print(); sp.restore();
    R.chk.apiAll = sp.calls === 1 && sp.pages === n;
    sp = stubPrint(); if (C().printOne) C().printOne(); sp.restore();
    R.chk.apiOne = sp.calls === 1 && sp.pages === 1 && sp.first === dt2;
    // the window's buttons: ghost ones - the class, no fill, readable on every theme (Previous / Next 4.5:1, the icon 3:1)
    var prev = q('#pnbCardDetails .pnb-cdet-prev'), next = q('#pnbCardDetails .pnb-cdet-next');
    R.chk.ghostClass = [prev, next, pb].every(function (b) { return !!b && b.classList.contains('pnb-cdet-ghost'); }) && !prev.disabled && !next.disabled;
    var themes = (window.__THEMES || []).filter(function (t) { return !t.legacy; }), filled = [], weak = [];
    for (var i = 0; i < themes.length && prev && next && pb; i++) {
      applyTheme(themes[i]); await sleep(60);
      [prev, next, pb].forEach(function (b) { var c = rgba(getComputedStyle(b).backgroundColor); if (c && c[3] > 0.02) filled.push([themes[i].id, b.className, getComputedStyle(b).backgroundColor]); });
      var rp = ratio(fgOf(prev), bgOf(prev)), rn = ratio(fgOf(next), bgOf(next)), ri = ratio(fgOf(pb), bgOf(pb));
      if (rp < 4.5 || rn < 4.5 || ri < 3) weak.push([themes[i].id, +rp.toFixed(2), +rn.toFixed(2), +ri.toFixed(2)]);
    }
    applyTheme({ id: 'theme-default', isDark: false, modern: false });
    R.chk.ghostFlat = !!pb && !!prev && !!next && themes.length >= 18 && filled.length === 0;
    R.chk.ghostContrast = !!pb && !!prev && !!next && themes.length >= 18 && weak.length === 0;
    R.info.ghost = { filled: filled.slice(0, 6), weak: weak.slice(0, 8) };
    if (C().closeDetails) C().closeDetails(); await sleep(80);
    // (2026-12-06, cprintn) page 2 of the view: its cards count on from page 1's
    var tr26 = qa('#resultsTable > tbody > tr')[25];
    window.Penumbra.findHost.showRow(tr26); await until(function () { return shownRows()[0] === tr26 && cards().length === 25; }, 5000); await sleep(250);
    fire('beforeprint'); var p26 = pages();
    R.info.page2 = { first: text(q('.pnb-cp-n', p26[0])), last: text(q('.pnb-cp-n', p26[24])), title: pgTitle(p26[0]), n: p26.length };
    R.chk.page2Head = p26.length === 25 && R.info.page2.first === 'Card 26 of 300' && R.info.page2.last === 'Card 50 of 300' && pgTitle(p26[0]) === text(q('.pnb-card-title', cards()[0]));
    fire('afterprint');
    // the table: a print is the table's, as before (no sheet; the table on paper)
    await pickView('table');
    fire('beforeprint'); await wantMedia('print');
    R.chk.tableWhenOff = !on() && !sheet() && getComputedStyle(q('#resultsTable')).display !== 'none' && getComputedStyle(q('#resultsTable')).visibility !== 'hidden';
    fire('afterprint'); await wantMedia('screen');
  };
  S.gprint = async function () {
    await until(function () { return on() && grps().length > 1 && cards().length > 0; }, 10000); await sleep(200);
    fire('beforeprint');
    var ps = pages(), all = cards(), g1 = grps()[1], f1 = g1 ? q('.pnb-card', g1) : null, at = f1 ? all.indexOf(f1) : -1;
    R.chk.gSheet = ps.length === all.length && all.length > 25;
    var want = g1 ? gname(g1) : null, got = (at >= 0 && ps[at]) ? text(q('.pnb-cp-path', ps[at])) : null;
    R.chk.gPath = !!want && got === want && pgTitle(ps[at]) === text(q('.pnb-card-title', f1));
    R.info.path = { want: want, got: got, at: at };
    fire('afterprint');
    // a folded band: its cards are not drawn, not printed
    var before = all.length, tg = tog(0); if (tg) tg.click();
    await until(function () { return cards().length < before; }, 4000); await sleep(150);
    fire('beforeprint');
    R.chk.foldFollowed = cards().length < before && pages().length === cards().length;
    fire('afterprint');
    tg = tog(0); if (tg) tg.click(); await until(function () { return cards().length === before; }, 4000); await sleep(150);
    // the board: a page names its lane
    window.Penumbra.groupMenu.layout('board', null);   // (bdlay) the group menu's own switch
    await until(function () { return !!(C().board && C().board().on) && qa('#pnbCardsHost .pnb-cards-lane').length > 1 && cards().length > 0; }, 8000); await sleep(200);
    var lanes = qa('#pnbCardsHost .pnb-cards-lane'), l1 = lanes[1], lc = l1 ? q('.pnb-card', l1) : null, li = lc ? cards().indexOf(lc) : -1;
    fire('beforeprint');
    var lp = li >= 0 ? pages()[li] : null, lw = l1 ? text(q('.pnb-cards-grpname', l1)) : null;
    R.chk.boardPath = !!lp && !!lw && text(q('.pnb-cp-path', lp)) === lw && pgTitle(lp) === text(q('.pnb-card-title', lc));
    R.info.board = { lane: lw, got: lp ? text(q('.pnb-cp-path', lp)) : null, li: li };
    fire('afterprint');
  };
  S.pprint = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 8000); await sleep(200);
    var cs = cards();
    fire('beforeprint');
    var ps = pages();
    R.chk.pSheet = ps.length === cs.length && !!ps[0] && text(q('.pnb-cp-n', ps[0])) === 'Tile 1 of ' + cs.length;
    var li = -1; for (var i = 0; i < cs.length; i++) if (!cs[i].classList.contains('is-total')) { li = i; break; }
    var lp = li >= 0 ? ps[li] : null;
    R.chk.pTile = !!lp && pgTitle(lp) === text(q('.pnb-card-title', cs[li])) && text(q('.pnb-card-bigval', lp)) === text(q('.pnb-card-bigval', cs[li]));
    await wantMedia('print');
    var act = qa('#pnbCardsPrint .pnb-cdet-actions');
    R.chk.pNoButton = act.length > 0 && act.every(function (a) { return getComputedStyle(a).display === 'none'; }) && qa('#pnbCardsPrint button').every(function (b) { return getComputedStyle(b).display === 'none'; });
    await wantMedia('screen');
    fire('afterprint');
    // (2026-12-06) the tile on the page NOW: a print measures the pivot's table (main.js penumbraPrintFit, 43aaef4), a change in the pivot's container, so
    // the tiles are drawn again 60 ms later and the ones read above are out of the page: a click on one of those opened nothing
    await sleep(250); cs = cards();
    if (cs[li]) { q('.pnb-card-title', cs[li]).click(); await until(detOpen, 3000); await sleep(200); }
    var dr = q('#pnbCardDetails .pnb-cdet-drill');
    R.chk.pDrillGhost = !!dr && dr.classList.contains('pnb-cdet-ghost') && (function () { var c = rgba(getComputedStyle(dr).backgroundColor); return !c || c[3] <= 0.02; })();
    if (C().closeDetails) C().closeDetails();
  };

  // (cfix, 2026-10-31) the user's card fixes: packed cards (the gap under a short card filled, the order kept, Up / Down in
  // the column, Pack the cards off / on, kept in the setup and the link); a wide part never widens a card's column; a
  // field's LABEL right-clicked: its heading's menu (on the card, in the details window); the details window lists a
  // hidden column the card shows; Configure cards: no Make default, Reset, All / None, sixteen, the lists' own dress;
  // an editor's Save writes what they see, savedToReport drops their own copy; a viewer's Save writes the report's
  function longText(rows, n) {
    var th = fth('H_TEXT'), id = th.getAttribute('data-column');
    window.Penumbra.cardsHost.fillRows(rows);
    rows.forEach(function (tr) { var c = tr.querySelector('td[data-column="' + id + '"]'); if (c) c.textContent = 'The Consortium for Advanced Simulation of Light Water Reactors was established to model reactors. '.repeat(n); });
  }
  // (cnest, 2026-11-02, the user) a right-click inside a nested table on a card - between its cells too - is its field's
  // menu, never the card's white space's, on the card and in the details window (and lit as its field on hover); Clear all
  // customizations is the last item of every menu holding it, under a separator, no two separators in a row: a card's
  // value, a label, the details window, the table's own (after This row as a card / Show as cards), a heading's
  function clearBtn() {
    var b = q('#spClearStorage');
    if (!b) { b = document.createElement('button'); b.id = 'spClearStorage'; b.type = 'button'; b.hidden = true; document.body.appendChild(b); }
    if (!b.__counted) { b.__counted = true; b.addEventListener('click', function (e) { e.stopImmediatePropagation(); e.preventDefault(); window.__cleared = (window.__cleared || 0) + 1; }, true); }
  }
  function gapPoint(box) {   // a point inside the nested table on none of its words (6px clear of each: HIT_PAD is 4)
    var r = box.getBoundingClientRect(), rg = document.createRange(), rs = [], w = document.createTreeWalker(box, 4), n, x, y;
    while ((n = w.nextNode())) if (/\S/.test(n.nodeValue)) { rg.selectNodeContents(n); Array.prototype.push.apply(rs, Array.prototype.slice.call(rg.getClientRects())); }
    for (y = r.top + 1; y < r.bottom - 1; y += 2) for (x = r.left + 1; x < r.right - 1; x += 2) {
      if (!rs.every(function (t) { return x < t.left - 6 || x > t.right + 6 || y < t.top - 6 || y > t.bottom + 6; })) continue;
      var e = document.elementFromPoint(x, y); if (e && box.contains(e)) return { x: x, y: y, el: e };
    }
    return null;
  }
  function clearOk(hasAct) {   // the open menu: Clear all last, a separator right above it, never two separators in a row
    var m = menu(), a = acts(); if (!m || a[a.length - 1] !== 'clearPrefs' || (hasAct && a.indexOf(hasAct) < 0)) return false;
    var its = qa('.pnb-hm-item', m), last = its[its.length - 1], prev = last.previousElementSibling;
    var seps = qa('.pnb-hm-sep', m), dbl = seps.some(function (s) { var p = s.previousElementSibling; return !p || p.classList.contains('pnb-hm-sep'); });
    return !!prev && prev.classList.contains('pnb-hm-sep') && !dbl;
  }
  function menuInfo() { var m = menu(); return m ? { name: text(q('.pnb-hm-name', m)), acts: acts(), seps: qa('.pnb-hm-sep', m).length } : null; }
  async function escMenu() { if (menu()) { keyOn(document.activeElement, 'Escape'); await sleep(80); } }
  S.cnest = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    clearBtn();
    var c0 = cards()[0], tr0 = shownRows()[0], dd = fdd(c0, 'H_TEXT'), box = dd ? q('.nested-json-container', dd) : null, gp = box ? gapPoint(box) : null;
    R.info.gap = { dd: !!dd, box: !!box, gp: gp ? [Math.round(gp.x), Math.round(gp.y), gp.el.className] : null };
    // hover: the field lit (its menu's place), then the right-click: the field's own menu, its cell marked
    if (gp) { gp.el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: gp.x, clientY: gp.y, view: window })); await sleep(40); }
    R.chk.nestHot = !!gp && dd.classList.contains('is-hot');
    if (gp) { rclick(gp.el, gp); await sleep(120); }
    R.info.nestMenu = menuInfo();
    R.chk.nestGapField = !!gp && !!menu() && text(q('.pnb-hm-name', menu())) === thName('H_TEXT') && acts().indexOf('sortAsc') >= 0 && acts().indexOf('copyRow') < 0 && td(tr0, 'H_TEXT').classList.contains('pnb-hm-cell');
    R.chk.clearLastCard = clearOk('cardSize');
    await escMenu();
    // the card's own white space (its padding) is still the card's menu: no Clear all there (the row's items alone)
    rclickWhite(c0); await sleep(120);
    R.info.whiteMenu = menuInfo();
    R.chk.whiteStillCard = !!menu() && text(q('.pnb-hm-name', menu())) !== thName('H_TEXT') && acts().indexOf('clearPrefs') === acts().length - 1 && acts().indexOf('cardSize') >= 0;   // (menufix: Clear all last, as every menu)
    await escMenu();
    // a label: its heading's menu, Clear all last
    var lab = q('.pnb-card-fields dt[data-colhead="V_DATE"]', c0), lp = lab ? textPoint(lab) : null;
    if (lab && lp) { rclick(lab, lp); await sleep(120); }
    R.info.labMenu = menuInfo();
    R.chk.clearLastLabel = !!lp && clearOk('cardConfig');
    await escMenu();
    // the details window: the same, its nested table's gaps its field's
    C().openDetails(c0); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var ddd = q('#pnbCardDetails dd[data-col="H_TEXT"]'), dbox = ddd ? q('.nested-json-container', ddd) : null, dgp = dbox ? gapPoint(dbox) : null;
    if (dgp) { rclick(dgp.el, dgp); await sleep(120); }
    R.info.detMenu = menuInfo();
    R.chk.nestGapDetails = !!dgp && !!menu() && text(q('.pnb-hm-name', menu())) === thName('H_TEXT') && acts().indexOf('sortAsc') < 0 && acts().indexOf('cardSize') < 0 && acts().indexOf('cardConfig') >= 0;   // (menufix2 I1)
    R.chk.clearLastDetails = clearOk('cardConfig');   // (menufix2 I1)
    await escMenu(); C().closeDetails(); await sleep(100);
  };
  S.ctclear = async function () {
    await until(function () { return !!sw() && !sw().hidden && !on(); }, 8000);
    window.__step = 'boot'; clearBtn();
    rclick(td(shownRows()[2], 'V_NAME')); await sleep(120); window.__step = 'menu1';
    R.info.tblMenu = menuInfo();
    R.chk.tableClearLast = clearOk('showCardRow') && acts().indexOf('showCards') >= 0;
    var it = menu() ? q('.pnb-hm-item[data-act="clearPrefs"]', menu()) : null;
    if (it) it.click(); window.__step = 'clicked'; await until(function () { return window.__cleared === 1; }, 2000); await sleep(80); window.__step = 'ran';
    R.info.cleared = { it: !!it, n: window.__cleared, menu: !!menu() };
    R.chk.clearRuns = !!it && window.__cleared === 1 && !menu();
    rclick(fth('V_NAME')); await sleep(120);
    R.info.headMenu = menuInfo();
    R.chk.headClearLast = clearOk('showCards'); window.__step = 'head';
    await escMenu(); window.__step = 'end';
  };
  // (cnest sweep, 2026-11-02) the card sweep's fixes: an Escape in Column options over the details window is the popover's
  // (the window stays); the window shown again mid-fade stays shown; a double-click's second click on the backdrop keeps
  // it (one click closes it); Alt / Ctrl keys are never a card step; Shift+F10 on the window's X leaves the browser its
  // menu; a grouped email cut by size heads only the groups it has cards of; a Board's Cols card greys Switch to table
  // layout with its reason; a Percent format's bar is the percentage shown; Find's wanted row let go with Find closed; a
  // page turn in the window over the table selects no card
  function clickN(el, d) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: d, view: window })); }
  // (csw2, 2026-11-02, the user: a second card sweep) the details window, a card's own clicks and menus
  // (cleft, 2026-11-03, the user: the second sweep's leftovers) a top-level group's own rows (never a cell's table's, a
  // card's); the count sort (desc) in that order; a 60-row table put inside the smallest group's cell / card
  function cl3Own(w) { return $(w).find('tbody tr:not(.search-hidden)').filter(function () { return !$(this).parents('td, .pnb-card').filter(function () { return $.contains(w, this); }).length; }).length; }
  function cl3Tops() { return $('#groupedResultsContainer').children('.group-wrapper').get(); }
  function cl3Sorted() { var t = cl3Tops(), n = t.map(cl3Own); for (var i = 1; i < n.length; i++) if (n[i - 1] < n[i]) return false; return t.length > 2; }
  function cl3Pad(into) { var d = document.createElement('div'), h = ''; for (var i = 0; i < 60; i++) h += '<tr><td>pad ' + i + '</td></tr>'; d.className = 'nested-json-container cl3pad'; d.innerHTML = '<table><tbody>' + h + '</tbody></table>'; into.appendChild(d); return d; }
  async function cl3Count(pick) {
    var G = window.Penumbra.groupMenu; G.sort('count', 'desc'); await sleep(200);
    var t = cl3Tops(), last = t[t.length - 1], into = last ? pick(last) : null, pad = into ? cl3Pad(into) : null;
    G.sort('count', 'asc');   // read at once: the redraw a sort brings (the bands' cards) takes the planted table away
    var first = cl3Tops()[0], info = { tops: t.length, into: !!into, own: cl3Tops().map(cl3Own).slice(0, 8), first: first === last };
    var ok = !!pad && first === last;
    if (pad && pad.parentNode) pad.parentNode.removeChild(pad);
    await sleep(250);
    return { ok: ok, info: info };
  }
  // two measures the builder names alike ("Sum", "Sum"): both on the tile, both in Sort by, the second worded Sum (2)
  // (clay, 2026-11-03, the user: named card layouts) Configure cards' Layouts: save the cards by name and pick them
  // back, a shared one (the list asked for when it opens), Escape closes the list first, Quick actions opens it
  S.clay1 = async function () {
    await until(function () { return on() && cards().length > 3; }, 8000); await sleep(200);
    var P = window.PenumbraPresets, calls = 0;
    if (!P) { R.info.noEngine = true; return; }
    P.shared._setTransport(function (method, url, body, cb) { calls++; setTimeout(function () { cb(200, { status: 'success', data: [{ ns: 'cards', name: 'Finance view', data: { v: 1, setup: { own: 1, title: 'V_STATUS' }, size: 'compact' }, created_by: 'X', updated_at: '' }], can_write: true, can_manage: true, sharing: false, me: 'X' }); }, 0); });
    C().openConfig(); await sleep(250);
    var chip = q('#pnbCcfgPresetMount .pnb-preset-chip');
    R.chk.chipThere = !!chip;
    if (!chip) return;
    function rowBy(name) { return qa('#pnbCcfgPresetMount .pnb-preset-pick').filter(function (b) { var n = q('.pnb-preset-rname', b); return !!n && text(n) === name; })[0] || null; }
    function popOpen() { var p = q('#pnbCcfgPresetMount .pnb-preset-pop'); return !!p && !p.hidden; }
    function t0of() { return text(q('.pnb-card-title', cards()[0])); }
    var t0 = t0of(), p0 = window.prompt;
    window.prompt = function () { return 'PI view'; };
    try { chip.click(); await sleep(250); var sv = rowBy('Save these cards…'); if (sv) sv.click(); await sleep(250); } finally { window.prompt = p0; }
    var saved = (P.list('cards') || []).map(function (e) { return e.name; });
    // another setup and size, then the layout back
    window.Penumbra.cardsHost.layoutSet({ own: 1, title: 'V_STATUS' }); C().setSize('large'); await sleep(300);
    var t1 = t0of();
    if (popOpen()) chip.click(); chip.click(); await sleep(250);
    var pr = rowBy('PI view'); if (pr) pr.click(); await sleep(350);
    var t2 = t0of();
    R.info.apply = { t0: t0, t1: t1, t2: t2, size: C().size(), saved: saved, pr: !!pr };
    R.chk.savedApplied = saved.indexOf('PI view') >= 0 && !!pr && t1 !== t0 && t2 === t0 && C().size() === 'standard' && C().configOpen();
    // a shared one: the list asked for when it opens
    if (popOpen()) chip.click(); chip.click();
    await until(function () { return !!rowBy('Finance view'); }, 3000); await sleep(100);
    var fr = rowBy('Finance view'); if (fr) fr.click(); await sleep(350);
    R.info.shared = { calls: calls, fr: !!fr, size: C().size(), title: t0of() };
    R.chk.sharedApplied = calls > 0 && !!fr && C().size() === 'compact' && t0of() !== t0;
    // Escape with the list open: the list closes, the window stays
    if (popOpen()) chip.click(); chip.click(); await sleep(200); var o1 = popOpen();
    keyOn(chip, 'Escape'); await sleep(200);
    R.info.esc = { o1: o1, pop: popOpen(), cfg: C().configOpen() };
    R.chk.escList = o1 && !popOpen() && C().configOpen();
    // Quick actions' Card layouts...: the window, its list open
    if (popOpen()) chip.click();
    C().closeConfig(); await sleep(200);
    var ok = C().openLayouts(); await sleep(250);
    R.info.ql = { ok: ok, cfg: C().configOpen(), pop: popOpen() };
    R.chk.openLayouts = ok === true && C().configOpen() && popOpen();
    if (popOpen()) chip.click();
    C().closeConfig();
  };
  S.pw3dup = async function () {
    await until(function () { return on() && C().state() && C().state().pivot === true && cards().length > 1; }, 15000); await sleep(300);
    var t = cards()[1], labs = t ? qa('.pnb-card-pvfields dt', t).map(text) : [], uniq = labs.filter(function (l, i) { return labs.indexOf(l) === i; });
    var sorts = ((C().pvSorts() || {}).list || []).map(function (e) { return e.label; });
    R.info.dup = { labs: labs.slice(0, 8), sorts: sorts.slice(0, 12), subs: qa('#pivotResultTable th.pivot-sub-header').slice(0, 4).map(text) };
    R.chk.dupFields = labs.length >= 2 && uniq.length === labs.length && labs.some(function (l) { return / Sum \(2\)$/.test(l); });
    R.chk.dupSort = sorts.some(function (l) { return / Sum \(2\)$/.test(l); }) && sorts.some(function (l) { return / Sum$/.test(l); });
  };
  // (2026-11-03, bdj, the user) a % change tile's value opens its breakdown: the click goes to the pivot's derived cell
  // (data-pv-drv, no drill keys of its own), whose breakdown is the cells it is computed from (brk)
  S.pw4drv = async function () {
    await until(function () { return on() && C().state() && C().state().pivot === true && cards().length > 1; }, 15000); await sleep(300);
    var rows = pvShownRows(), tr = rows.filter(function (r) { return r.hasAttribute('data-pivot-row'); })[0], tile = tr ? cards()[rows.indexOf(tr)] : null;   // (gtlast) no total ahead of it
    var dds = tile ? qa('.pnb-card-pvfields dd[data-pvc]', tile) : [];
    var drv = dds.filter(function (x) { var td = tr.cells[parseInt(x.getAttribute('data-pvc'), 10)]; return !!td && td.hasAttribute('data-pv-drv') && !td.hasAttribute('data-col-key'); });
    R.info.drv = { rows: rows.length, dds: dds.length, drv: drv.length };
    var dd = drv.length ? drv[drv.length - 1] : null;   // the last column's: it compares with the one before it
    if (dd) dd.click();
    var opened = await until(function () { return !!q('.infobox-overlay .pnb-bd-note'); }, 4000);
    var o = q('.infobox-overlay');
    R.info.drv.title = o ? text(q('.pnb-dlg-title', o)) : null;
    R.chk.drvTile = !!dd && opened && !detOpen() && /^Chg: /.test(R.info.drv.title || '');
    qa('.infobox-overlay .close-lightbox').forEach(function (b) { b.click(); });
    await until(function () { return !q('.infobox-overlay'); }, 2000);
  };
  // grouped cards with a group summary: the card email's headings carry it; the count sort never counts a card's table
  S.gw3agg = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(500);
    var lw = qa('#groupedResultsContainer .group-wrapper.group-leaf')[0], ga = lw ? q(':scope > .group-header > .group-agg-summary', lw) : null, gat = ga ? (q('.group-agg-label', ga).textContent + q('.group-agg-value', ga).textContent).replace(/\s+/g, ' ').trim() : '';
    var b = mailBox(C().emailHtml({ size: 'standard' })), heads = qa('div[style*="border-radius:6px"]', b).map(text);
    R.info.agg = { gat: gat, head0: heads[0], heads: heads.length };
    R.chk.aggHead = !!gat && /^Sum of H_AMT: [\d,.$]+$/.test(gat) && heads.some(function (h) { return h.indexOf(gat) >= 0 && !/% of total/.test(h); });
    var r = await cl3Count(function (w) { return q('.pnb-card', w); });
    R.info.cntCard = r.info; R.chk.cntCard = r.ok;
  };
  // the grouped table (no cards): a nested table inside a cell is no group's rows
  S.gw3cnt = async function () {
    await until(function () { return qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(400);
    var r = await cl3Count(function (w) { return $(w).find('tbody tr:not(.search-hidden) > td').get()[1] || null; });
    R.info.cntCell = r.info; R.chk.cntCell = r.ok;
  };
  // a report without cards, the table shown: an editor's size from an earlier visit is no card setup to Save
  S.ct3save = async function () {
    await until(function () { return !!C() && shownRows().length > 0; }, 8000); await sleep(300);
    var HH = window.Penumbra.cardsHost, sg0 = HH.sizeGet, au = 'unset';
    HH.sizeGet = function () { return 'large'; };
    try { au = C().authored(); } catch (e) { au = 'threw ' + e; } finally { HH.sizeGet = sg0; }
    R.info.save = { au: au, on: on(), rep: C().report() };
    R.chk.sizeNoWrite = !on() && !C().report() && (au === null || au === undefined);
  };
  S.cw2det = async function () {
    await until(function () { return on() && cards().length > 5; }, 8000); await sleep(200);
    // a drag that selected a card's text: the selection stays, no window
    var t0 = q('.pnb-card-title', cards()[0]), rg = document.createRange(), sx = getSelection();
    rg.selectNodeContents(t0); sx.removeAllRanges(); sx.addRange(rg);
    t0.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, view: window })); await sleep(250);
    R.info.sel = { txt: String(getSelection()), open: detOpen() };
    R.chk.selNoWin = !detOpen() && String(getSelection()).trim() !== '';
    getSelection().removeAllRanges(); if (detOpen()) C().closeDetails(); await sleep(120);
    // a press inside the box let go on the backdrop: the window stays (one click on the backdrop still closes it: csweep)
    C().openDetails(cards()[1]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var dd = q('#pnbCardDetails dd') || q('#pnbCardDetails .pnb-cdet-body');
    dd.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    det().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, view: window })); await sleep(250);
    R.chk.dragKeeps = detOpen();
    if (!detOpen()) { C().openDetails(cards()[1]); await until(function () { return detOpen(); }, 3000); await sleep(150); }
    // the body scrolled down, then Next: the next card from its top (the body is what scrolls)
    var st = document.createElement('style'); st.textContent = '#pnbCardDetails .pnb-cdet-body::after { content: ""; display: block; height: 3000px; }'; document.head.appendChild(st); await sleep(100);
    var bd = q('#pnbCardDetails .pnb-cdet-body'); bd.scrollTop = 500; var y0 = bd.scrollTop;
    q('#pnbCardDetails .pnb-cdet-next').click(); await sleep(250);
    R.info.top = { y0: y0, y1: q('#pnbCardDetails .pnb-cdet-body').scrollTop, at: C().details().at };
    R.chk.bodyTop = y0 > 0 && C().details().at === 2 && q('#pnbCardDetails .pnb-cdet-body').scrollTop === 0;
    st.parentNode.removeChild(st);
    // Previous to the first card: the button greys, the focus goes to the window, the arrows go on
    C().closeDetails(); await sleep(120);
    C().openDetails(cards()[1]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var pb = q('#pnbCardDetails .pnb-cdet-prev'); pb.focus(); pb.click(); await sleep(250);
    var ae = document.activeElement, inWin = !!ae && !!ae.closest && !!ae.closest('#pnbCardDetails'), dis0 = pb.disabled;
    keyOn(ae || document.body, 'ArrowRight'); await sleep(200);
    R.info.end = { dis: dis0, ae: ae ? (ae.className || ae.tagName) : null, at: C().details().at };
    R.chk.endFocus = dis0 && inWin && ae !== pb && C().details().at === 1;
    // a menu the mouse opened over the window: Escape closes the menu, the window stays
    var dv = q('#pnbCardDetails dd[data-col="V_DATE"]'), pv = dv ? textPoint(dv) : null;
    q('#pnbCardDetails .pnb-cdet-box').focus();
    if (dv && pv) { rclick(dv, pv); await sleep(150); }
    var had = !!menu();
    keyOn(q('#pnbCardDetails .pnb-cdet-box'), 'Escape'); await sleep(250);
    R.info.escm = { had: had, menu: !!menu(), open: detOpen() };
    R.chk.escMenuFirst = had && !menu() && detOpen();
    if (menu()) await escMenu();
    if (detOpen()) C().closeDetails(); await sleep(150);
    // no menu engine (rolled back): the browser's own menu on a card, never none
    var CM0 = window.Penumbra.colMenu; window.Penumbra.colMenu = null;
    var ev = rclick(q('.pnb-card-title', cards()[2])); await sleep(120);
    window.Penumbra.colMenu = CM0;
    R.chk.noEngine = !ev.defaultPrevented && !menu();
    if (menu()) await escMenu();
    // markClipped's own button: no second pass for it (a pass would take this stray one away)
    await sleep(300);
    var c3 = cards().filter(function (c) { return !q(':scope > .pnb-card-more', c); })[3], fb = document.createElement('button');
    fb.type = 'button'; fb.className = 'pnb-card-more'; c3.appendChild(fb); await sleep(350);
    R.chk.clipNoRepass = fb.isConnected;
    if (fb.parentNode) fb.parentNode.removeChild(fb); await sleep(100);
    // Filter by value... from a card's field, then Escape: the focus back on the card (its heading is hidden)
    var c4 = cards()[4], d4 = fdd(c4, 'V_DATE'), p4 = d4 ? textPoint(d4) : null;
    c4.focus(); if (d4 && p4) { rclick(d4, p4); await sleep(150); }
    var fi = menu() ? q('.pnb-hm-item[data-act="filter"]', menu()) : null;
    if (!fi && menu()) { var sub = await openSub('filterMenu'); fi = sub ? q('.pnb-hm-item[data-act="filter"]', sub) : null; }
    if (fi) fi.click();
    var pn = await until(function () { return !!q('#pnbHeadPanel'); }, 3000); await sleep(200);
    keyOn(document.activeElement || document.body, 'Escape'); await sleep(250);
    var ae2 = document.activeElement;
    R.info.panel = { fi: !!fi, pn: !!pn, gone: !q('#pnbHeadPanel'), ae: ae2 ? (ae2.className || ae2.tagName) : null };
    R.chk.panelFocus = !!fi && !!pn && !q('#pnbHeadPanel') && ae2 === c4;
    if (q('#pnbHeadPanel')) keyOn(q('#pnbHeadPanel'), 'Escape');
    if (menu()) await escMenu();
    // a table's view link names no size: the viewer's own (else the report's), never Medium
    var HH = window.Penumbra.cardsHost, vl0 = HH.viewLink, sg0 = HH.sizeGet, z = null;
    HH.viewLink = function () { return { cards: false, size: null, setup: null }; }; HH.sizeGet = function () { return 'large'; };
    try { C().setReport(C().report()); z = C().size(); } catch (e) { z = 'threw ' + e; }
    HH.viewLink = vl0; HH.sizeGet = sg0; try { C().setReport(C().report()); } catch (e) { }
    R.info.tlink = z;
    R.chk.tableLinkSize = z === 'large';
  };
  // a value in a card's nested table: its own sub-cell's Filter to
  S.cw2nest = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(200);
    var dd = fdd(cards()[0], 'H_TEXT'), sc = dd ? qa('.nested-json-cell', dd).filter(function (x) { return text(x) === 'Call'; })[0] : null, pt = sc ? textPoint(sc) : null;
    if (sc && pt) { rclick(sc, pt); await sleep(150); }
    function fl(root) { return root ? qa('.pnb-hm-item[data-act="cellFilter"]', root).map(text) : []; }
    var labs = fl(menu());
    if (menu() && !labs.length) { var sub = await openSub('filterMenu'); labs = fl(sub); }
    R.info.nest = { sc: !!sc, cells: dd ? qa('.nested-json-cell', dd).length : -1, menu: menuInfo(), labs: labs };
    R.chk.subFilter = labs.some(function (l) { return l.indexOf('Filter to "Call"') === 0; });
    if (menu()) await escMenu();
  };
  // 1,003 rows, all on a page: This row as a card past the cards drawn; Show more's focus
  S.cw2more = async function () {
    await until(function () { return on() && cards().length >= 1000; }, 15000); await sleep(300);
    C().openDetails(cards()[0]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var far = shownRows()[1002], got = far ? C().openRow(far) : 'none';
    R.info.row = { got: got, at: C().details().at };
    R.chk.rowNotDrawn = got === false;
    if (detOpen()) C().closeDetails(); await sleep(150);
    var mb = q('#pnbCardsHost > .pnb-cards-more .pnb-cards-morebtn'), n0 = cards().length;
    if (mb) { mb.focus(); mb.click(); }
    await until(function () { return cards().length > n0; }, 5000); await sleep(200);
    var ae = document.activeElement, at = (ae && ae.classList && ae.classList.contains('pnb-card')) ? cards().indexOf(ae) : -1;
    R.info.more = { mb: !!mb, n0: n0, n1: cards().length, at: at, ae: ae ? (ae.className || ae.tagName) : null };
    R.chk.moreFocus = !!mb && at === n0;
  };
  // Download as PDF: a row's Shared note on its card's page
  S.cw2pdf = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    await journalOn();
    await until(function () { return cards().length > 0 && cards().every(function (c) { return !!panelOf(c); }); }, 4000); await sleep(200);
    var J = window.Penumbra.journalInlineNotes, h0 = J.html;
    J.html = function () { return '<div class="journal-rownote-inline"><div class="pnb-sharednote-text">Shared w2 note</div><div class="pnb-sharednote-meta">Last edited by Tester</div></div>'; };
    var ok = true; try { await loadJs('jspdf-2.5.1.umd.min.js'); await loadJs('jspdf-autotable-3.5.23.min.js'); } catch (e) { ok = false; }
    // (2026-11-18, cardpdf) a PDF carries notes only with the report's "Notes in copies and downloads" on: on for this one
    var b64 = null, nx0 = window._penumbraJournalNotesExport; window._penumbraJournalNotesExport = true;
    try { b64 = ok && window.__HC.gpdf ? await window.__HC.gpdf({ cards: true }) : null; } finally { J.html = h0; window._penumbraJournalNotesExport = nx0; }
    var txt = b64 ? atob(b64) : '';
    R.info.pdf = { ok: ok, len: txt.length, st: C().pdf && C().pdf(), note: txt.indexOf('(Note)'), shared: txt.indexOf('(Shared w2 note') };
    R.chk.pdfShared = txt.indexOf('(Note)') >= 0 && txt.indexOf('(Shared w2 note') >= 0;
  };
  // Stacked bands (2,500 rows, packed): Down at a band's last row; a band's Show more and another grouping
  S.gw2band = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .pnb-cards-inband .pnb-card').length > 0; }, 20000); await sleep(400);
    var gs = qa('#pnbCardsHost .pnb-cards-grid').filter(function (g) { return !!q('.pnb-card', g); });
    var g0c = gs[0] ? qa('.pnb-card', gs[0]) : [], last = g0c[g0c.length - 1], first1 = gs[1] ? q('.pnb-card', gs[1]) : null;
    if (last) { last.focus(); keyOn(last, 'ArrowDown'); } await sleep(200);
    R.info.band = { grids: gs.length, packed: host().classList.contains('is-packed'), moved: document.activeElement === first1 };
    R.chk.bandDown = gs.length > 1 && host().classList.contains('is-packed') && !!first1 && document.activeElement === first1;
    function n(w) { return qa(':scope > .group-content > .pnb-cards-inband .pnb-card', w).length; }
    var w1 = qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !!q(':scope > .group-content > .pnb-cards-bandmore', w); })[0];
    var n0 = w1 ? n(w1) : 0, b1 = w1 ? q(':scope > .group-content > .pnb-cards-bandmore .pnb-cards-morebtn', w1) : null;
    if (b1) b1.click(); await until(function () { return !!w1 && n(w1) > n0; }, 5000); await sleep(200);
    var n1 = w1 ? n(w1) : 0, ws = qa('#groupedResultsContainer .group-wrapper[data-group-col]'), was = ws.map(function (w) { return w.getAttribute('data-group-col'); });
    ws.forEach(function (w) { w.setAttribute('data-group-col', 'W2_OTHER'); });
    C().redraw(); await sleep(300);
    var n2 = w1 ? n(w1) : 0;
    ws.forEach(function (w, i) { w.setAttribute('data-group-col', was[i]); });
    R.info.regroup = { n0: n0, n1: n1, n2: n2 };
    R.chk.regroupResets = n1 > n0 && n2 === n0;
  };
  // a grouped email cut by size: a folded group past the cut keeps its heading
  S.gw2mail = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(500);
    var leaves = qa('#groupedResultsContainer .group-wrapper.group-leaf'), lw = leaves[leaves.length - 1], nm = text(q(':scope > .group-header .group-name', lw));
    var CC = C(), one = mailCards(mailBox(CC.emailHtml({ size: 'standard' })))[0], budget = one ? one.parentNode.outerHTML.length * 2 + 200 : 3000;
    lw.classList.remove('open');
    var b = mailBox(CC.emailHtml({ size: 'standard', budget: budget }));
    lw.classList.add('open');
    var heads = qa('div[style*="border-radius:6px"]', b).map(text);
    R.info.fold = { nm: nm, heads: heads.length, last: heads[heads.length - 1], omitted: /omitted/.test(b.textContent) };
    R.chk.foldedHeadKept = !!nm && /omitted/.test(b.textContent) && heads.some(function (h) { return h.indexOf(nm) === 0; });
  };
  // pivot tiles (a tile per V_ID): the setup read once a draw; out of the pivot, the tile's pick and window go
  S.pw2piv = async function () {
    await until(function () { return on() && C().state() && C().state().pivot === true && cards().length > 20; }, 15000); await sleep(300);
    var HH = window.Penumbra.cardsHost, lg = HH.layoutGet, calls = 0;
    HH.layoutGet = function () { calls++; return lg.apply(this, arguments); };
    try { C().redraw(); } finally { HH.layoutGet = lg; }
    R.info.lg = { calls: calls, tiles: cards().length };
    R.chk.setupOnce = calls > 0 && calls < 20 && cards().length > 50;
    var cs = cards(); cs[3].focus(); keyOn(cs[3], ' '); await sleep(150);
    var s0 = C().selected();
    C().openDetails(cs[3]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    q('#exitPivotModeBtn').click();
    await until(function () { return on() && C().state() && C().state().pivot === false && cards().length > 0; }, 8000); await sleep(400);
    R.info.sw = { s0: s0, s1: C().selected(), cur: qa('#pnbCardsHost .pnb-card[aria-current="true"]').length, det: C().details().open };
    R.chk.selGone = s0 === 3 && C().selected() === null && qa('#pnbCardsHost .pnb-card[aria-current="true"]').length === 0;
    R.chk.detGone = !C().details().open;
  };
  // 1,003 tiles: Next at the last tile drawn draws the next step
  S.pw2next = async function () {
    await until(function () { return on() && C().state() && C().state().pivot === true && cards().length >= 1000; }, 30000); await sleep(400);
    var cs = cards(), n0 = cs.length;
    R.chk.gtFirstStep = n0 === 1001 && cs[n0 - 1].classList.contains('is-total') && !cs[n0 - 2].classList.contains('is-total') && !!q('#pnbCardsHost .pnb-cards-morebtn');   // (gtlast) the total after the 1,000 drawn
    C().openDetails(cs[n0 - 1]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var nb = q('#pnbCardDetails .pnb-cdet-next'), en = !!nb && !nb.disabled;
    if (nb) nb.click(); await sleep(600);
    var cs1 = cards(), at1 = C().details().at;
    R.info.pn = { n0: n0, n1: cs1.length, at: at1, en: en, st: C().state() && C().state().more, title: detTitle() };
    R.chk.pivotNextOn = en && cs1.length > n0 && at1 === n0 - 1 && !!cs1[at1] && !cs1[at1].classList.contains('is-total') && detTitle() === text(q('.pnb-card-title', cs1[at1]))
      && cs1[cs1.length - 1].classList.contains('is-total');   // (gtlast) from the total: the first new row, the total last again
  };
  S.csweep = async function () {
    await until(function () { return on() && cards().length > 3; }, 8000); await sleep(150);
    var cs = cards();
    C().openDetails(cs[0]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var dd = q('#pnbCardDetails dd[data-col="V_DATE"]'), pt = dd ? textPoint(dd) : null;
    if (dd && pt) { rclick(dd, pt); await sleep(150); }
    var oi = menu() ? q('.pnb-hm-item[data-act="options"]', menu()) : null;
    if (oi) oi.click();
    await until(function () { return qa('.sp-sumtype-menu').some(function (m) { return m.getClientRects().length > 0; }); }, 3000); await sleep(150);
    var pop = qa('.sp-sumtype-menu').filter(function (m) { return m.getClientRects().length > 0; })[0] || null, ae = document.activeElement;
    keyOn(ae || document.body, 'Escape'); await sleep(250);
    R.info.pop = { item: !!oi, pop: !!pop, focus: ae ? (ae.id || ae.className || ae.tagName) : null, popAfter: qa('.sp-sumtype-menu').some(function (m) { return m.getClientRects().length > 0; }), open: detOpen() };
    R.chk.escOverPopover = !!pop && detOpen();
    qa('.sp-sumtype-menu').forEach(function (m) { m.style.display = 'none'; });
    if (menu()) await escMenu();
    if (detOpen()) C().closeDetails(); await sleep(150);
    // X, then a card opened again within main.js's fade of a .close-lightbox window
    C().openDetails(cards()[1]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    q('#pnbCardDetails .pnb-cdet-close').click(); await sleep(60);
    C().openDetails(cards()[2]); await sleep(900);
    R.info.fade = { open: C().details().open, disp: det().style.display, op: det().style.opacity };
    R.chk.reopenMidFade = detOpen() && det().style.display !== 'none';
    // a double-click's second click on the backdrop keeps the window; one click there closes it
    if (!detOpen()) { C().openDetails(cards()[2]); await until(function () { return detOpen(); }, 3000); await sleep(150); }
    clickN(det(), 2); await sleep(150);
    R.chk.dblKeeps = detOpen();
    clickN(det(), 1); await sleep(250);
    R.chk.backdropCloses = !detOpen();
    // Alt / Ctrl with an arrow or Enter: never a card step (Alt+Left is Back)
    cs = cards(); cs[1].focus(); await sleep(40);
    var ev1 = new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }); cs[1].dispatchEvent(ev1);
    var ev2 = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }); cs[1].dispatchEvent(ev2); await sleep(150);
    var cardStay = document.activeElement === cs[1] && !ev1.defaultPrevented && !ev2.defaultPrevented && !detOpen();
    C().openDetails(cs[1]); await until(function () { return detOpen(); }, 3000); await sleep(150);
    var at0 = C().details().at, ev3 = new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true });
    (q('#pnbCardDetails .pnb-cdet-box') || det()).dispatchEvent(ev3); await sleep(150);
    R.info.alt = { cardStay: cardStay, at0: at0, at1: C().details().at, p3: ev3.defaultPrevented };
    R.chk.altKeys = cardStay && C().details().at === at0 && !ev3.defaultPrevented;
    // Shift+F10 on the window's X: no card menu (the browser's own)
    var xb = q('#pnbCardDetails .pnb-cdet-close'); xb.focus();
    var ev4 = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }); xb.dispatchEvent(ev4); await sleep(150);
    R.chk.menuKeyOnButton = !ev4.defaultPrevented && !menu() && detOpen();
    if (menu()) await escMenu();
    C().closeDetails(); await sleep(120);
  };
  S.gsweep = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(500);
    var CC = window.Penumbra.cards, one = mailCards(mailBox(CC.emailHtml({ size: 'standard' })))[0];
    var budget = one ? one.parentNode.outerHTML.length * 2 + 200 : 3000;
    var b = mailBox(CC.emailHtml({ size: 'standard', budget: budget })), heads = Array.prototype.slice.call(b.querySelectorAll('div[style*="border-radius:6px"]'));
    var bare = heads.filter(function (hd) { var t = hd.nextElementSibling; return !(t && t.tagName === 'TABLE' && mailCards(t).length > 0); });
    R.info.cut = { budget: budget, heads: heads.length, bare: bare.length, cards: mailCards(b).length };
    R.chk.cutNoHeads = heads.length > 0 && mailCards(b).length > 0 && bare.length === 0 && /omitted/.test(b.textContent);
  };
  S.gbcols = async function () {
    await until(function () { return on() && !!q('#pnbCardsHost .pnb-cards-lane'); }, 10000); await sleep(300);
    C().sync(); await sleep(150);
    // (2026-11-12, suite catch-up) the Layout line's switch, not round P's link: a board greys its Table (aria-disabled,
    // the reason in its title), Cards stays picked, and a click on Table leaves the board as it is
    var b = cvOpt('table'), reason = /Layout in Configure Grouping/.test((b && b.title) || '');
    R.info.bcols = { has: !!b, off: b && b.classList.contains('is-off'), aria: b && b.getAttribute('aria-disabled'), title: b && b.title, sel: cvSel() };
    if (b) b.click(); await sleep(300);
    R.chk.boardColsGreyed = !!b && b.classList.contains('is-off') && b.getAttribute('aria-disabled') === 'true' && reason && cvSel() === 'cards' && on() && !!q('#pnbCardsHost .pnb-cards-lane');
  };
  S.cpct = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(200);
    var rows = shownRows(), out = [];
    for (var i = 0; i < 3; i++) { var c = cards()[i], m = c ? q('.pnb-card-meter', c) : null; out.push({ shown: tdText(rows[i], 'V_AMOUNT'), w: m ? parseFloat(m.firstElementChild.style.width) : null, label: m ? m.getAttribute('aria-label') : null }); }
    R.info.pct = out;
    R.chk.pctBar = out.every(function (o) { var p = parseFloat(String(o.shown).replace(/[%,]/g, '')); return /%$/.test(String(o.shown)) && o.w !== null && Math.abs(o.w - p) < 0.2; });
    R.chk.pctLabel = out.every(function (o) { return !!o.label && /%$/.test(o.label) && o.label.indexOf(o.shown) > 0; });
  };
  S.cfindgo = async function () {
    await until(function () { return on() && cards().length >= 1000; }, 15000); await sleep(300);
    var rows = shownRows(), tgt = rows[1001], ti = rowIdx(tgt), calls = [], orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () { if (this.classList && this.classList.contains('pnb-card')) calls.push(this.getAttribute('data-row')); return orig.apply(this, arguments); };
    var got = C().findMirror.reveal(tgt);
    var more = q('#pnbCardsHost > .pnb-cards-more .pnb-cards-morebtn') || q('#pnbCardsHost > .pnb-cards-more button');
    if (more) more.click();
    await until(function () { return cards().length > 1000; }, 6000); await sleep(400);
    Element.prototype.scrollIntoView = orig;
    R.info.findgo = { got: got, more: !!more, n: cards().length, calls: calls.slice(0, 5), ti: ti };
    R.chk.findLetGo = got === false && !!more && cards().length > 1000 && calls.indexOf(String(ti)) < 0;
  };
  S.ctsel = async function () {
    await until(function () { return !!sw() && !sw().hidden && !on() && shownRows().length === 25; }, 8000);
    var rows = shownRows(), ok = await rowWin(rows[24]);
    var nx = q('#pnbCardDetails .pnb-cdet-next'); if (nx) nx.click(); await sleep(600);
    var turned = detOpen() && C().details().tr !== rows[24];
    C().closeDetails(); await sleep(150);
    await pickView('cards');
    var marked = cards().filter(function (c) { return c.getAttribute('aria-current') === 'true'; }).length;
    R.info.tsel = { ok: ok, turned: turned, marked: marked, sel: C().selected() };
    R.chk.pageTurnNoSel = ok && turned && marked === 0 && C().selected() === null;
  };
  function rclickWhite(card) { var r = card.getBoundingClientRect(); return rclick(card, { x: r.left + 3, y: r.bottom - 3 }); }   // (cfix) a card's padding: its white space
  function rectOf(el) { var r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), b: Math.round(r.bottom), r: Math.round(r.right) }; }
  function textPoint(el) { var rg = document.createRange(); rg.selectNodeContents(el); var rs = rg.getClientRects()[0]; return rs ? { x: rs.left + 3, y: rs.top + rs.height / 2 } : null; }
  S.cfix = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var rows = shownRows();
    longText([rows[0], rows[3]], 3); C().redraw(); await sleep(300);
    var cs = cards(), per = 0, t0 = rectOf(cs[0]).t;
    while (per < cs.length && rectOf(cs[per]).t === t0) per++;
    // the card under the short card 1: right under it (its gap), not under the row's tallest (card 0)
    var c1 = rectOf(cs[1]), c0 = rectOf(cs[0]), under = null;
    for (var i = per; i < cs.length && !under; i++) { var r = rectOf(cs[i]); if (Math.abs(r.l - c1.l) <= 2) under = r; }
    var gap = parseFloat(getComputedStyle(q('#pnbCardsHost .pnb-cards-grid')).columnGap) || 0;
    R.info.pack = { per: per, c0: c0, c1: c1, under: under, gap: gap, pk: C().pack && C().pack() };
    R.chk.packFills = host().classList.contains('is-packed') && per >= 2 && c0.b - c1.b > 100 && !!under && Math.abs(under.t - (c1.b + gap)) <= 3;
    R.chk.orderKept = same(cardRows(), shownRows().map(rowIdx)) && cs.slice(0, per).every(function (c) { return rectOf(c).t === t0; });
    // Up / Down: the card above or below in the same column
    cs[1].focus(); key(cs[1], 'ArrowDown'); await sleep(60);
    var dn = document.activeElement, dr = dn && dn.classList.contains('pnb-card') ? rectOf(dn) : null;
    key(dn, 'ArrowUp'); await sleep(60);
    R.info.keys = { dn: dr, back: document.activeElement === cs[1] };
    R.chk.keysColumn = !!dr && Math.abs(dr.l - c1.l) <= 2 && !!under && dr.t === under.t && document.activeElement === cs[1];
    // a wide part (as a note with a long unbroken line) stays inside the card: the fields keep its width
    var w = document.createElement('div'); w.style.whiteSpace = 'nowrap'; w.textContent = 'W'.repeat(300); cs[2].appendChild(w);
    var dl2 = q('.pnb-card-fields', cs[2]), wr = { card: rectOf(cs[2]).r, dl: dl2 ? rectOf(dl2).r : null };
    w.parentNode.removeChild(w); R.info.wide = wr;
    R.chk.wideStays = wr.dl !== null && wr.dl <= wr.card;
    // a field's label: its column heading's menu, the label lit; Configure cards and the card's items after it
    cs = cards();
    var lab = qa('.pnb-card-fields dt', cs[2]).filter(function (d) { return d.getAttribute('data-colhead') === 'V_ID'; })[0] || null, pt = lab ? textPoint(lab) : null;
    if (lab && pt) rclick(lab, pt); await sleep(200);
    var m = menu(), ma = m ? acts(m) : [];
    R.info.labMenu = { has: !!lab, acts: ma.slice(0, 30), title: m && m.getAttribute('aria-label'), lit: !!lab && lab.classList.contains('is-menu-for') };
    R.chk.labelMenu = !!m && m.getAttribute('aria-label') === thName('V_ID') && ma.indexOf('sortAsc') >= 0 && ma.indexOf('cardConfig') >= 0 && ma.indexOf('copyRow') < 0 && !!lab && lab.classList.contains('is-menu-for');
    if (window.Penumbra.colMenu && window.Penumbra.colMenu.close) window.Penumbra.colMenu.close(); await sleep(100);
    // the white space beside the label (past its text): the card's own menu, never the heading's
    var cr2 = rectOf(cs[2]);
    rclick(cs[2], { x: cr2.l + 3, y: cr2.b - 3 }); await sleep(150);
    var m2 = menu(); R.info.white = m2 ? acts(m2).slice(0, 12) : null;
    R.chk.whiteIsCard = !!m2 && acts(m2).indexOf('sortAsc') < 0;
    if (window.Penumbra.colMenu && window.Penumbra.colMenu.close) window.Penumbra.colMenu.close(); await sleep(100);
    // the details window: the card's hidden field (H_TEXT) listed, no other hidden column; its label's menu (no Sort there)
    C().openDetails(cards()[0]); await until(detOpen, 3000); await sleep(150);
    var names = detPairs().map(function (p) { return p[0]; });
    R.info.det = names;
    R.chk.detCardField = names.indexOf(thName('H_TEXT')) >= 0 && names.filter(function (n) { return /^H_/.test(n); }).length === 1 && names.indexOf(thName('V_NAME')) >= 0;
    var dlab = qa('#pnbCardDetails .pnb-cdet-fields dt').filter(function (d) { return d.getAttribute('data-colhead') === 'V_DATE'; })[0] || null, dpt = dlab ? textPoint(dlab) : null;
    if (dlab && dpt) rclick(dlab, dpt); await sleep(200);
    var m3 = menu(), a3 = m3 ? acts(m3) : [];
    R.info.detMenu = a3.slice(0, 30);
    R.chk.detLabelMenu = !!m3 && m3.getAttribute('aria-label') === thName('V_DATE') && a3.indexOf('sortAsc') < 0 && a3.indexOf('hide') >= 0 && detOpen();
    if (window.Penumbra.colMenu && window.Penumbra.colMenu.close) window.Penumbra.colMenu.close(); await sleep(100);
    C().closeDetails(); await sleep(150);
    // Configure cards: Reset, no Make default, the lists' own dress
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var sel = q('#pnbCcfgTitle1'), cssel = getComputedStyle(sel);
    R.info.win = { reset: text(cbtn('pnb-ccfg-reset')), def: !!cbtn('pnb-ccfg-default'), app: cssel.appearance, rad: cssel.borderTopLeftRadius, sub: text(q('#pnbCcfgSub')), clear: !!cbtn('pnb-ccfg-nodefault') };
    R.chk.windowWords = text(cbtn('pnb-ccfg-reset')) === 'Reset' && !cbtn('pnb-ccfg-default') && !cbtn('pnb-ccfg-nodefault') && !cbtn('pnb-ccfg-editor') && /Everyone's cards/.test(text(q('#pnbCcfgSub')))
      && qa('.pnb-ccfg-tips li', cfg()).filter(vis).length === 4 && /details window/.test(cfg().textContent) && !/Make default/.test(cfg().textContent);   // (cardsweep3) the fourth tip: what the window sets up
    R.chk.listsStyled = cssel.appearance === 'none' && parseFloat(cssel.borderTopLeftRadius) >= 4 && /url\(/.test(cssel.backgroundImage);
    // All: sixteen ticked (the table's order), kept; None: Automatic
    var pa = q('.pnb-ccfg-pickall[data-chips="pnbCcfgFields"]', cfg()); if (pa) pa.click(); await sleep(250);
    var all = { count: text(q('#pnbCcfgFieldsCount')), mine: mine() && mine().fields, slots: slots() && slots().fields };
    var pn = q('.pnb-ccfg-picknone[data-chips="pnbCcfgFields"]', cfg()); if (pn) pn.click(); await sleep(250);
    var none = { count: text(q('#pnbCcfgFieldsCount')), mine: mine() && mine().fields, slots: slots() && slots().fields };
    R.info.allNone = { all: all, none: none };
    R.chk.allNone = /^(\d+) of \1$/.test(all.count) && !!all.mine && all.mine.length === parseInt(all.count, 10) && all.mine.length >= 6 && all.mine.every(function (n) { return !/^H_/.test(n) || n === 'H_TEXT'; }) && !!all.slots && all.slots.length === all.mine.length && none.count === 'Automatic' && !none.mine && !!none.slots && none.slots.length === 3;
    // an editor's Save writes the cards shown; the window says it is not saved yet; savedToReport: the editor's own copy goes
    setSel('pnbCcfgTitle1', 'V_STATUS'); await sleep(200);
    var b = bsoCards(), sub1 = text(q('#pnbCcfgSub'));
    R.info.save = { b: b, sub: sub1 };
    R.chk.editorSaves = !!b && b.title === 'V_STATUS' && b.fields === undefined && /Not saved yet/.test(sub1);
    var pv = window.penumbra_vars.canEditReport; window.penumbra_vars.canEditReport = false;
    var bv = bsoCards(); window.penumbra_vars.canEditReport = pv;
    R.chk.viewerSavesReport = !!bv && bv.title === 'V_NAME' && same(bv.fields, ['H_TEXT', 'V_ID', 'V_DATE']);
    if (C().savedToReport) C().savedToReport(b); await sleep(200);
    R.info.saved = { mine: mine(), rep: C().report(), sub: text(q('#pnbCcfgSub')), reset: cbtn('pnb-ccfg-reset').disabled };
    R.chk.savedDropsMine = !mine() && !!C().report() && C().report().title === 'V_STATUS' && slots().title === 'V_STATUS' && /Everyone's cards/.test(text(q('#pnbCcfgSub'))) && cbtn('pnb-ccfg-reset').disabled;
    // Pack the cards off: the rows as before (no spans), kept in the setup and the link; on again
    var pk = q('#pnbCcfgPack'), was = !!pk && pk.checked;
    if (pk) flip(pk); await sleep(300);
    cs = cards();
    var spans = cs.filter(function (c) { return !!c.style.gridRowEnd; }).length, mo = mine(), lk = window.PenumbraViewLink.build(), dk = window.PenumbraViewLink.decode(lk.token), b2 = bsoCards();
    R.info.off = { was: was, packed: host().classList.contains('is-packed'), spans: spans, mine: mo, cl: dk && dk.cl, b: b2 };
    R.chk.packOff = was && !host().classList.contains('is-packed') && spans === 0 && !!mo && mo.nopack === 1 && !!dk && !!dk.cl && dk.cl.nopack === 1 && !!b2 && b2.nopack === 1;
    if (pk) flip(pk); await sleep(300);
    R.chk.packOn = host().classList.contains('is-packed') && cards().every(function (c) { return /^span \d+$/.test(c.style.gridRowEnd); }) && (!mine() || !mine().nopack);
    C().closeConfig();
  };
  // (cfix) a report whose setup has Pack the cards off: drawn in rows; the window's box unticked
  S.cfixB = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    R.chk.reportNoPack = !!C().report() && C().report().nopack === 1 && !host().classList.contains('is-packed') && cards().every(function (c) { return !c.style.gridRowEnd; });
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    R.chk.boxFollows = !!q('#pnbCcfgPack') && q('#pnbCcfgPack').checked === false;
    C().closeConfig();
  };
  // (cfix) over a pivot: Pack the cards is in the window too, kept beside the tiles' setup
  S.pfix = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var packed0 = host().classList.contains('is-packed');
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var pk = q('#pnbCcfgPack'), shown = !!pk && vis(pk);
    if (pk) flip(pk); await sleep(400);
    var lay = C().layout(); R.info.pv = { packed0: packed0, shown: shown, lay: lay, packed: host().classList.contains('is-packed') };
    R.chk.pivotPackOff = packed0 && shown && !!lay && lay.nopack === 1 && !host().classList.contains('is-packed') && (mine() || {}).nopack === 1;
    C().closeConfig();
  };

  // (packfix, 2026-11-18, the user on ?id=int-col-mat: "pack the cards seems to do nothing, and it doesnt even stick after
  // clicking done") over a pivot, on a report saved with Pack the cards off: ticking it packs the tiles and is kept (pack: 1,
  // over the report's nopack) - it only dropped the viewer's nopack, so the report's came back
  S.pfixB = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 10000); await sleep(200);
    var rep = C().report(), packed0 = host().classList.contains('is-packed');
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var pk = q('#pnbCcfgPack'), box0 = !!pk && pk.checked;
    if (pk && !pk.checked) flip(pk); await sleep(400);
    var lay = C().layout(), packed = host().classList.contains('is-packed'), spans = cards().filter(function (c) { return /^span \d+$/.test(c.style.gridRowEnd); }).length;
    C().closeConfig(); await sleep(200);
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var box1 = !!q('#pnbCcfgPack') && q('#pnbCcfgPack').checked;
    C().closeConfig();
    R.info.pfixB = { rep: rep, packed0: packed0, box0: box0, lay: lay, packed: packed, spans: spans, box1: box1, mine: mine() };
    R.chk.pivotPackOn = !!rep && rep.nopack === 1 && !packed0 && box0 === false && packed && spans > 0;
    R.chk.packKept = !!lay && lay.pack === 1 && !lay.nopack && (mine() || {}).pack === 1 && box1 === true && host().classList.contains('is-packed');
  };

  // (cfix2, 2026-10-31) the user's first test of cfix: a repaint (restyle: a theme change) wiped the packing (one squashed
  // row); the window's switches on one row; Download as PDF while cards show = the cover, then a portrait page per card
  // (the emailed PDF, called without the ask, stays the table); the Download dialog's PDF row says so
  function loadJs(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  S.cfixprint = async function () {
    await until(function () { return on() && cards().length === 25; }, 8000); await sleep(200);
    var g0 = q('#pnbCardsHost .pnb-cards-grid'), h0 = g0 ? g0.getBoundingClientRect().height : 0;
    document.body.classList.add('theme-dark-blue'); await sleep(600);
    document.body.classList.remove('theme-dark-blue'); await sleep(600);
    var g = q('#pnbCardsHost .pnb-cards-grid'), cs = cards(), hh = g ? g.getBoundingClientRect().height : 0;
    R.info.restyle = { before: Math.round(h0), after: Math.round(hh), spans: cs.filter(function (c) { return !!c.style.gridRowEnd; }).length, n: cs.length };
    R.chk.restyleKeeps = cs.length === 25 && cs.every(function (c) { return /^span \d+$/.test(c.style.gridRowEnd); }) && hh > 300 && Math.abs(hh - h0) < 4;
    // the window: Show field labels and Pack the cards side by side, under the chips; Card size alone in its row
    C().openConfig(); await until(cfgShown, 3000); await sleep(100);
    var lb = q('#pnbCcfgLabels'), pk = q('#pnbCcfgPack'), lr = lb ? lb.getBoundingClientRect() : null, pr = pk ? pk.getBoundingClientRect() : null, ch = q('#pnbCcfgFields');
    R.info.checks = { lb: lr && [lr.left, lr.top], pk: pr && [pr.left, pr.top], same: !!lb && !!pk && lb.closest('.pnb-cards-row') === pk.closest('.pnb-cards-row') };
    R.chk.switchesRow = !!lr && !!pr && lb.closest('.pnb-cards-row') === pk.closest('.pnb-cards-row') && Math.abs(lr.top - pr.top) < 3 && pr.left > lr.right && !!ch && pr.top > ch.getBoundingClientRect().bottom
      && !q('#pnbCcfgSize').closest('.pnb-cards-row').querySelector('input[type="checkbox"]');
    C().closeConfig(); await sleep(100);
    // the Download dialog's PDF row while cards show
    var pn = q('#downloadActionsLightbox .pnb-cards-pdfnote');
    R.info.pdfNote = pn ? text(pn) : null;
    R.chk.pdfNote = !!pn && !pn.hidden && /one page per card \(25 cards\)/.test(text(pn)) && !q('#downloadActionsLightbox .pnb-cards-printnote');   // (2026-11-15) the PDF note stands alone now
    // Download as PDF: the cover, then a page per card, portrait; the email's call (no ask) is the table's
    var ok = true; try { await loadJs('jspdf-2.5.1.umd.min.js'); await loadJs('jspdf-autotable-3.5.23.min.js'); } catch (e) { ok = false; }
    var b64 = ok && window.__HC.gpdf ? await window.__HC.gpdf({ cards: true }) : null, txt = b64 ? atob(b64) : '';
    var t3 = text(q('.pnb-card-title', cards()[2]));
    R.info.pdf = { ok: ok, len: txt.length, pages: (txt.match(/\/Type \/Page[^s]/g) || []).length, portrait: (txt.match(/\/MediaBox \[0 0 612\.?\d* 792/g) || []).length, st: C().pdf && C().pdf(), t3: t3 };
    R.chk.pdfCards = !!txt && R.info.pdf.pages === 26 && R.info.pdf.portrait === 25 && /\(Card 3 of 300\)/.test(txt) && /25 of 300 cards on this download/.test(txt) && txt.indexOf('(' + t3 + ')') >= 0 && /\(Downloaded /.test(txt);   // (2026-12-06) cprintn: the printed page's count and foot
    var b2 = ok && window.__HC.gpdf ? await window.__HC.gpdf() : null, tx2 = b2 ? atob(b2) : '';
    R.info.pdfTable = { pages: (tx2.match(/\/Type \/Page[^s]/g) || []).length, cardWord: /\(Card 1 of/.test(tx2) };
    R.chk.pdfTableStays = !!tx2 && !/\(Card 1 of/.test(tx2) && (tx2.match(/\/MediaBox \[0 0 612\.?\d* 792/g) || []).length === 0;
  };
  // (cfix2) the board: each lane as tall as the room from the board's top to the status bar
  S.gfix2 = async function () {
    window.Penumbra.groupMenu.layout('board', null); await until(function () { return C().board().on && qa('#pnbCardsHost .pnb-cards-lane').length > 0; }, 8000); await sleep(400);   // (bdlay) the group menu's own switch
    var ex = qa('#pnbCardsHost .pnb-cards-lane.is-closed .pnb-cards-grptoggle'); ex.forEach(function (b) { b.click(); }); await sleep(600);
    var lanes = qa('#pnbCardsHost .pnb-cards-lane'), sbr = q('#pnbStatusBar').getBoundingClientRect(), bh = C().boardH ? C().boardH() : null;
    var bot = Math.max.apply(null, lanes.map(function (l) { return l.getBoundingClientRect().bottom; }));
    R.info.board = { bh: bh, bottom: Math.round(bot), sb: Math.round(sbr.top), max: lanes.map(function (l) { return getComputedStyle(l).maxHeight; }), h: lanes.map(function (l) { return Math.round(l.getBoundingClientRect().height); }), inner: innerHeight };
    R.chk.lanesFit = !!bh && bh >= 360 && lanes.length > 0 && lanes.every(function (l) { return getComputedStyle(l).maxHeight === bh + 'px'; }) && (bot <= sbr.top + 1 || bh === 360);
    R.chk.laneFilled = lanes.some(function (l) { return l.getBoundingClientRect().height >= bh - 2; });   // (the fixture's lanes hold more than a window of cards)
    window.Penumbra.groupMenu.layout('stacked', null); await sleep(300);
  };

  // (cchips) a list column's values as chips: one per value (each once, the cell's order, the text between kept unseen),
  // six on a card and +N more, every one in the details window; a pair, a link, plain text untouched; the cell's highlight
  // on the chips (a theme switch too) and their contrast on every theme; Click to filter on a chip = that value's rows;
  // Find past the six shows them
  function chipEls(dd) { return dd ? qa('.pnb-cchip', dd) : []; }
  function chipsVis(dd) { return chipEls(dd).filter(vis).map(text); }
  function cardOf(k) { return q('#pnbCardsHost .pnb-card[data-row="' + k + '"]'); }
  function fdd(c, col) { return c ? q('.pnb-card-fields dd[data-col="' + col + '"]', c) : null; }
  function itemsOf(s, sep) { var seen = {}, out = []; String(s == null ? '' : s).replace(/^@@HTML/, '').replace(/<[^>]*>/g, '').split(sep).forEach(function (p) { p = p.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, ''); if (p && !seen[p]) { seen[p] = 1; out.push(p); } }); return out; }
  function trOf(c) { var k = c ? c.getAttribute('data-row') : null, rs = shownRows(); for (var i = 0; i < rs.length; i++) if (String(rowIdx(rs[i])) === k) return rs[i]; return null; }
  function moreWord(b) { return b ? getComputedStyle(b, '::before').content : null; }
  // (cdash) the Email Report dialog's As cards body: Penumbra.cards.emailHtml() - mail-safe cards of the page's rows
  function rgbOf(c) { var d = document.createElement('i'); d.style.color = c; return d.style.color; }   // (csched) a colour as the browser writes it
  function mailBox(html) { var b = document.createElement('div'); b.innerHTML = html || ''; return b; }
  function mailCards(b) { return Array.prototype.slice.call(b.querySelectorAll('td > div[style*="border-radius:8px"]')); }
  function mailChips(c) { return Array.prototype.slice.call(c.querySelectorAll('span[style*="border-radius:9px"]')).map(text); }
  function pageRows() { return qa('#resultsTable > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }); }
  // (csched) the saved view: what the server Save records while cards show, and a report saved so opening in cards
  function savedState() { var b = window.__saves[window.__saves.length - 1]; var st = b && b.state_data; try { if (typeof st === 'string') st = JSON.parse(st); } catch (e) { st = null; } return st; }
  async function serverSave() {
    var n = window.__saves.length;
    window.jQuery('#confirmServerSaveBtn').prop('disabled', false).trigger('click');
    await until(function () { return window.__saves.length > n; }, 8000); await sleep(200);
    return window.__saves.length > n ? savedState() : null;
  }
  S.csave = async function () {
    await until(function () { return on() && cards().length > 0 && !!fdd(cardOf(0), 'H_TEXT'); }, 8000); await sleep(400);
    var C = window.Penumbra.cards, v = C.savedView ? C.savedView() : null;
    R.info.v = v;
    R.chk.savedNow = !!v && v.open === 1 && !!v.sent && v.sent.title === 'V_ID' && same(v.sent.sub, ['V_NAME']) && v.sent.big === 'H_AMT' && v.sent.pill === 'V_STATUS'
                     && v.sent.bar === 'H_NUM' && same(v.sent.fields, ['H_TEXT', 'V_DATE', 'V_LINK']);
    R.chk.savedLists = !!v && !!v.sent && !!v.sent.lists && v.sent.lists.H_TEXT === 'dsemi' && Object.keys(v.sent.lists).length === 1;
    var st = await serverSave(), cc = st && st.viewOptions && st.viewOptions.cards;
    R.info.saved = cc;
    R.chk.saveWrites = !!cc && cc.open === 1 && !!cc.sent && cc.sent.title === 'V_ID' && cc.title === 'V_ID' && !!cc.sent.lists;
    // (csz, the user) the saved view carries the size the cards show (the scheduled email draws them at it)
    C.setSize('large'); await sleep(200); var vz = C.savedView(); C.setSize('standard'); await sleep(200);
    R.info.sentSize = [v && v.sent && v.sent.size, vz && vz.sent && vz.sent.size, cc && cc.sent && cc.sent.size];
    R.chk.sentSize = !!v && v.sent.size === 'standard' && !!vz && vz.sent.size === 'large' && !!cc && cc.sent.size === 'standard';
    C.setReport({}); C.set('cards'); await sleep(500);   // the guesses: a title and three fields resolved, by name
    var g = C.savedView ? C.savedView() : null;
    R.info.g = g;
    R.chk.guessResolved = !!g && !!g.sent && typeof g.sent.title === 'string' && g.sent.title.length > 0 && Array.isArray(g.sent.fields) && g.sent.fields.length === 3;
    C.setReport({ title: 'V_ID', open: 1, sent: { title: 'V_ID' } }); C.set('cards'); await sleep(300);   // a report saved showing cards
    var au = C.authored();
    R.chk.linkClean = !!au && au.title === 'V_ID' && !('open' in au) && !('sent' in au);
    // (csz) a saved view's size read back: a size kept, anything else dropped
    C.setReport({ title: 'V_ID', open: 1, sent: { title: 'V_ID', size: 'xl' } }); var rz1 = C.report();
    C.setReport({ title: 'V_ID', open: 1, sent: { title: 'V_ID', size: 'huge' } }); var rz2 = C.report();
    R.info.sentKept = [rz1 && rz1.sent, rz2 && rz2.sent];
    R.chk.sentSizeKept = !!rz1 && !!rz1.sent && rz1.sent.size === 'xl' && !!rz2 && !!rz2.sent && rz2.sent.size === undefined;
    C.setReport({ title: 'V_ID', open: 1, sent: { title: 'V_ID' } }); C.set('cards'); await sleep(300);
    C.set('table'); await sleep(400);
    var t = C.savedView ? C.savedView() : 'x';
    st = await serverSave(); cc = st && st.viewOptions ? st.viewOptions.cards : null;
    R.info.table = [t, cc];
    R.chk.tableClears = t === null && !!st && (!cc || (!('open' in cc) && !('sent' in cc)));
  };
  S.copen = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000); await sleep(300);
    R.chk.opensCards = on() && cards().length > 0 && !document.body.classList.contains('pnb-cards-off');
  };
  S.cmail = async function () {
    await until(function () { return on() && cards().length > 0 && !!fdd(cardOf(0), 'H_TEXT'); }, 8000); await sleep(400);
    var C = window.Penumbra.cards, F = window.__rowsFixture, n0 = cards().length, h0 = q('#pnbCardsHost').innerHTML.length;
    R.chk.mailOffered = !!C.emailable && C.emailable() === true;
    var html = C.emailHtml ? C.emailHtml({ size: 'standard' }) : null, m = C.mail ? C.mail() : null, b = mailBox(html), cs = mailCards(b), rows = pageRows();
    R.info.m = m; R.info.n = [cs.length, rows.length]; R.info.head = (html || '').slice(0, 600);
    R.chk.mailCount = !!m && cs.length === rows.length && m.shown === rows.length && m.total === rows.length && !m.truncated && rows.length > 10;
    R.chk.mailCols = cs.length > 0 && cs.every(function (c) { return c.parentNode.parentNode.children.length === 3; });   // (cmsize) Standard: three a row
    R.chk.mailTitle = cs.length > 2 && [0, 1, 2].every(function (k) { return cs[k].firstElementChild.textContent.trim() === text(td(rows[k], 'V_ID')); });
    // the layout wears no class and no css variable (a cell's own content may keep its classes, as the table's email does: a resolver link);
    // no button, svg, script or input; every Click to Filter / replace link made plain text
    R.chk.mailPlain = !!html && !b.querySelector('div[class], table[class], tr[class], td[class], span[class]:not(a span)') && html.indexOf('var(--') === -1
        && !/<(button|svg|script|input)/i.test(html) && !/data-(search|replace)=/.test(html) && b.querySelectorAll('a.resolver-link').length > 0;
    var lk = td(rows[0], 'V_LINK'), srcLink = lk ? lk.querySelector('a[data-search]') : null;
    R.info.link = lk ? lk.innerHTML.slice(0, 160) : null;
    R.chk.mailCleaned = !!srcLink && !!cs[0] && cs[0].textContent.indexOf('Find open') > -1 && !cs[0].querySelector('a[data-search], a[data-replace]');
    var want0 = itemsOf(F[0].H_TEXT, ';'), ch0 = cs[0] ? mailChips(cs[0]) : [];
    R.info.chips0 = ch0;
    R.chk.mailChips = want0.length === 9 && same(ch0, want0);
    var ok = cs[0] ? Array.prototype.slice.call(cs[0].querySelectorAll('span[style*="border-radius:9px"]')).filter(function (x) { return text(x) === 'Okafor, Ada'; })[0] : null;
    R.info.okafor = ok ? ok.getAttribute('style') : null;
    R.chk.mailRuled = !!ok && ok.style.backgroundColor === 'rgb(232, 245, 233)' && ok.style.color === 'rgb(27, 94, 32)';
    var kc = -1; rows.some(function (tr, i) { if (text(td(tr, 'V_STATUS')) === 'Closed') { kc = i; return true; } return false; });
    var pill = kc > -1 && cs[kc] ? cs[kc].querySelector('span[style*="border-radius:10px"]') : null;
    R.info.pill = [kc, pill ? pill.getAttribute('style') : null];
    R.chk.mailPill = !!pill && text(pill) === 'Closed' && pill.style.backgroundColor === 'rgb(255, 235, 238)' && pill.style.color === 'rgb(198, 40, 40)';
    // (cfb8, the user: the pill not honoured) the pill as the screen draws it: outlined in the text's colour, no fill; a ruled
    // pill in its rule's colours, its outline clear
    var plain0 = cs.map(function (c) { return c.querySelector('span[style*="border-radius:10px"]'); }).filter(function (p) { return !!p && !p.style.backgroundColor; })[0];
    R.info.pillPlain = plain0 ? plain0.getAttribute('style') : null;
    R.chk.mailPillOutlined = !!plain0 && plain0.style.borderTopStyle === 'solid' && plain0.style.borderTopWidth === '1px' && plain0.style.borderTopColor === plain0.style.color && !!plain0.style.color
      && !!pill && pill.style.borderTopColor === 'transparent';
    R.chk.mailBig = cs.length > 0 && cs.every(function (c, i) { var t = text(td(rows[i], 'H_AMT')); return !t || (c.querySelector('span[style*="font-size:19px"]') || {}).textContent === t; });   // (cmsize) Standard's 19px
    R.chk.mailBar = cs.filter(function (c) { return !!c.querySelector('td[style*="height:6px"][width]'); }).length > cs.length / 2;
    var lab = cs[0] ? Array.prototype.slice.call(cs[0].querySelectorAll('td[style*="white-space:nowrap"]')).map(text) : [];
    R.info.labels = lab;
    R.chk.mailLabels = lab.length === 3 && lab.every(function (x) { return x.length > 0; });
    R.chk.screenSame = cards().length === n0 && q('#pnbCardsHost').innerHTML.length === h0;
    // (csched) the report's theme: Default Light's roles, then Dark Blue's - the registry's vars (themes.js), lent to the
    // harness's one-entry PENUMBRA_THEMES stub for this check alone and taken back (no other scenario sees them)
    var REG = window.PENUMBRA_THEMES || (window.PENUMBRA_THEMES = {}), lent = {};
    function lend(id) { var t = (window.__THEMES || []).filter(function (x) { return x.id === id; })[0]; lent[id] = Object.prototype.hasOwnProperty.call(REG, id) ? REG[id] : undefined; REG[id] = Object.assign({}, REG[id] || {}, { vars: (t && t.vars) || {} }); return REG[id].vars; }
    var keep = document.body.className, keepT = document.body.getAttribute('data-theme');
    var dv = lend('theme-default'), dk = lend('theme-dark-blue');
    document.body.setAttribute('data-theme', 'theme-default');
    var hz = C.emailHtml({ size: 'standard' }), card0 = mailCards(mailBox(hz))[0], chip0 = card0 ? card0.querySelector('span[style*="border-radius:9px"]') : null;
    R.chk.mailDefaultTheme = !!card0 && !!dv['bg-surface'] && card0.style.backgroundColor === rgbOf(dv['bg-surface']) && card0.firstElementChild.style.color === rgbOf(dv['text-main'])
                             && !!chip0 && chip0.style.borderColor === rgbOf(dv['border-color']);
    var tdb = (window.__THEMES || []).filter(function (x) { return x.id === 'theme-dark-blue'; })[0];
    if (tdb) applyTheme(tdb);
    var hd = C.emailHtml({ size: 'standard' }), cdl = mailCards(mailBox(hd)), cd = cdl[0], chd = cdl[1] ? cdl[1].querySelector('span[style*="border-radius:9px"]') : null, wrap = mailBox(hd).firstElementChild;   // card 1's list: no highlight on it
    R.info.dark = [cd ? cd.getAttribute('style') : null, dk['bg-surface'], dk['text-main']];
    R.chk.mailThemed = !!tdb && !!cd && !!dk['bg-surface'] && dk['bg-surface'] !== dv['bg-surface'] && cd.style.backgroundColor === rgbOf(dk['bg-surface']) && cd.firstElementChild.style.color === rgbOf(dk['text-main'])
                       && !!chd && chd.style.backgroundColor === rgbOf(dk['bg-surface-alt']) && !!wrap && wrap.style.backgroundColor === rgbOf(dk['bg-body']);
    document.body.className = keep; if (keepT) document.body.setAttribute('data-theme', keepT); else document.body.removeAttribute('data-theme');
    Object.keys(lent).forEach(function (id) { if (lent[id] === undefined) delete REG[id]; else REG[id] = lent[id]; });
    var h2 = C.emailHtml({ size: 'standard', budget: 6000 }), m2 = C.mail(), cs2 = mailCards(mailBox(h2));
    R.info.m2 = m2;
    R.chk.mailBudget = !!m2 && m2.truncated && m2.shown > 0 && m2.shown < m2.total && cs2.length === m2.shown && /Showing \d+ of [\d,]+ cards - [\d,]+ cards? omitted/.test(h2);
    var h3 = C.emailHtml({ size: 'compact' }), cs3 = mailCards(mailBox(h3));
    R.chk.mailCompact = cs3.length === rows.length && cs3.every(function (c) { return c.parentNode.parentNode.children.length === 4 && !c.querySelector('span[style*="border-radius:9px"]') && !c.querySelector('td[style*="height:6px"]'); });
    var cs4 = mailCards(mailBox(C.emailHtml({ size: 'xl' })));
    R.chk.mailXl = cs4.length === rows.length && cs4.every(function (c) { return c.parentNode.parentNode.children.length === 1; });
    // (cmsize, the user: the sizes were not respected) each size its own layout - the cards a row, the title's and the big
    // number's type, the card's padding: the screen's one size to the next (Standard and Large were sent alike) - and the
    // send's own call (main.js passes no size) takes the size the cards show
    var WANT = { compact: [4, '12px', '16px', '8px 9px'], standard: [3, '13px', '19px', '11px 12px'], large: [2, '15px', '22px', '14px 16px'], xl: [1, '17px', '26px', '18px 20px'] }, szInfo = {};
    R.chk.mailSized = Object.keys(WANT).map(function (z) {
      var w = WANT[z], cz = mailCards(mailBox(C.emailHtml({ size: z }))), c0 = cz[0];
      var big = cz.some(function (c) { return !!c.querySelector('span[style*="font-size:' + w[2] + ';font-weight:bold"]'); });
      szInfo[z] = c0 ? [cz.length, c0.parentNode.parentNode.children.length, c0.firstElementChild.style.fontSize, big, c0.style.padding] : null;
      return !!c0 && cz.length === rows.length && c0.parentNode.parentNode.children.length === w[0] && c0.firstElementChild.style.fontSize === w[1] && big && c0.style.padding === w[3];
    }).every(Boolean);
    R.info.sized = szInfo;
    C.setSize('large'); await until(function () { return host().classList.contains('is-large'); }, 4000); await sleep(150);
    var hl = C.emailHtml({}), ml = C.mail(), cl = mailCards(mailBox(hl));
    R.info.shown = [ml && ml.size, ml && ml.cols, cl.length, cl[0] ? cl[0].firstElementChild.style.fontSize : null];
    R.chk.mailShownSize = !!ml && ml.size === 'large' && ml.cols === 2 && cl.length === rows.length && cl[0].parentNode.parentNode.children.length === 2 && cl[0].firstElementChild.style.fontSize === '15px';
    C.emailHtml({ size: 'standard' }); var mm2 = C.mail();   // (cfb8) Medium asked for while Large shows: Medium
    R.chk.mailMediumAsked = !!mm2 && mm2.size === 'standard' && mm2.cols === 3;
    C.setSize('standard'); await sleep(150);
  };
  S.gmail = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(500);
    var C = window.Penumbra.cards;
    function leaves() { return qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !w.classList.contains('search-hidden') && w.style.display !== 'none'; }); }
    var L = leaves(), k;
    for (k = 0; k < L.length; k++) {   // the first two open, the third closed
      var want = k < 2, hd = L[k].querySelector(':scope > .group-header');
      if (L[k].classList.contains('open') !== want && hd) { hd.click(); await sleep(250); }
    }
    await sleep(400); L = leaves();
    R.info.open = L.map(function (w) { return w.classList.contains('open'); });
    var html = C.emailHtml ? C.emailHtml({ size: 'standard' }) : null, b = mailBox(html);
    var heads = Array.prototype.slice.call(b.querySelectorAll('div[style*="border-radius:6px"]'));
    function nm(w) { var g = w.querySelector(':scope > .group-header .group-name'); return g ? g.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function cnt(w) { var g = w.querySelector(':scope > .group-header .group-count'); return g ? g.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function rowsOf(w) { return qa(':scope > .group-content > table > tbody > tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); }); }
    function cardsAfter(h) { var t = h.nextElementSibling; return (t && t.tagName === 'TABLE') ? mailCards(mailBox(t.outerHTML)) : []; }
    R.info.heads = heads.map(function (h) { return h.textContent; }).slice(0, 6);
    R.chk.grpHeads = heads.length === L.length && L.length > 2;
    R.chk.grpNames = heads.length === L.length && heads.every(function (h, i) { return h.firstElementChild && h.firstElementChild.textContent === nm(L[i]); });
    R.chk.grpCounts = heads.length === L.length && heads.every(function (h, i) { var c = h.children[1]; return !cnt(L[i]) || (c && c.textContent === cnt(L[i])); });
    R.chk.grpOpenCards = heads.length > 1 && L[0].classList.contains('open') && cardsAfter(heads[0]).length === rowsOf(L[0]).length && rowsOf(L[0]).length > 0
                         && cardsAfter(heads[1]).length === rowsOf(L[1]).length;
    R.chk.grpClosed = heads.length > 2 && !L[2].classList.contains('open') && cardsAfter(heads[2]).length === 0;
    R.chk.grpTitles = heads.length > 0 && (function () { var c = cardsAfter(heads[0]), r = rowsOf(L[0]); return c.length > 0 && c.every(function (x, i) { return x.firstElementChild.textContent.trim() === text(td(r[i], 'V_ID')); }); })();
  };
  S.pmail = async function () {
    await until(function () { return !!q('#pivotResultTable'); }, 8000); await sleep(400);
    var C = window.Penumbra.cards;
    R.chk.noPivot = typeof C.emailable === 'function' && C.emailable() === false && C.emailHtml() === null;
  };
  S.cchips = async function () {
    await until(function () { return on() && cards().length > 0 && !!fdd(cardOf(0), 'H_TEXT'); }, 8000); await sleep(400);
    var F = window.__rowsFixture, d0 = fdd(cardOf(0), 'H_TEXT'), mb = d0 ? q('.pnb-cchips-more', d0) : null, want0 = itemsOf(F[0].H_TEXT, ';'), k;
    R.info.c0 = { cls: d0 && d0.className, vis: chipsVis(d0), n: d0 && d0.getAttribute('data-chips'), more: moreWord(mb), html: d0 && d0.innerHTML.slice(0, 300) };
    R.chk.listChips = !!d0 && d0.classList.contains('is-chips') && want0.length === 9 && same(chipEls(d0).map(text), want0);
    R.chk.capShown = same(chipsVis(d0), want0.slice(0, 6)) && !!mb && vis(mb) && moreWord(mb) === '"+3 more"' && mb.getAttribute('aria-expanded') === 'false' && /3 more values/.test(mb.getAttribute('aria-label') || '');
    // every list reads as its cell does, the text between kept (and unseen)
    var all = qa('#pnbCardsHost .pnb-card-fields dd.is-chips'), bad = [];
    all.forEach(function (dd) { var c = dd.closest('.pnb-card'), tr = trOf(c), t = tr ? td(tr, dd.getAttribute('data-col')) : null; if (!t || dd.textContent !== t.textContent) bad.push(c.getAttribute('data-row')); });
    R.info.text = { n: all.length, bad: bad.slice(0, 5) };
    R.chk.textSame = all.length > 100 && bad.length === 0;
    var seps = qa('#pnbCardsHost .pnb-card-fields .pnb-cchip-sep').filter(vis);
    R.chk.sepHidden = seps.length > 100 && seps.every(function (s) { return s.getBoundingClientRect().width === 0; });
    var d1 = fdd(cardOf(1), 'H_TEXT'), d2 = fdd(cardOf(2), 'H_TEXT');
    R.info.d12 = [chipEls(d1).map(text), chipEls(d2).map(text)];
    R.chk.eachOnce = same(chipEls(d1).map(text), ['Palmtag, Scott', 'Smith, Jo']);
    R.chk.oneValue = same(chipEls(d2).map(text), ['Kumar, Ravi']) && !q('.pnb-cchips-more', d2);
    // short chips side by side, each as wide as its text (card 2's codes: P220 | K104 | R377 on one line)
    var c2c = chipEls(fdd(cardOf(2), 'H_CODE')), rcs = c2c.map(function (x) { return x.getBoundingClientRect(); });
    R.info.inline = rcs.map(function (r) { return [Math.round(r.left), Math.round(r.top), Math.round(r.width)]; });
    R.chk.inlineChips = rcs.length === 3 && rcs.every(function (r) { return Math.abs(r.top - rcs[0].top) < 1 && r.width > 20 && r.width < 60; }) && rcs[1].left > rcs[0].right && rcs[2].left > rcs[1].right;
    var pc = 0, nameOk = 0, pb = [];
    for (k = 0; k < 20; k++) {
      var ck = cardOf(k), dc = fdd(ck, 'H_CODE'), dn = fdd(ck, 'V_NAME'), tn = ck ? td(trOf(ck), 'V_NAME') : null;
      if (dc && dc.classList.contains('is-chips') && same(chipEls(dc).map(text), F[k].H_CODE.split('|'))) pc++; else pb.push(k);
      if (dn && tn && !dn.classList.contains('is-chips') && !q('.pnb-cchip', dn) && dn.innerHTML === tn.innerHTML && /^Lname\d+, \w+$/.test(text(dn))) nameOk++;
    }
    R.info.pipe = pb.slice(0, 4);
    R.chk.pipeChips = pc === 20;
    R.chk.pairPlain = nameOk === 20;
    var st0 = fdd(cardOf(0), 'V_STATUS');
    R.chk.plainPlain = !!st0 && !st0.classList.contains('is-chips') && !q('.pnb-cchip', st0);
    var d3 = fdd(cardOf(3), 'H_TEXT'), a3 = d3 ? q('a', d3) : null;
    R.chk.linkKept = !!a3 && a3.getAttribute('href') === '#x' && !q('.pnb-cchip', d3);
    // the highlight rule's colours on the chips, none on the value
    var hr = null; for (k = 5; k < 60 && hr === null; k++) if (/Okafor/.test(F[k].H_TEXT)) hr = k;
    function ruled() { var dh = hr !== null ? fdd(cardOf(hr), 'H_TEXT') : null, ch = chipEls(dh); return ch.length > 0 && ch.every(function (x) { return x.style.backgroundColor === 'rgb(232, 245, 233)' && x.classList.contains('is-ruled'); }) && !dh.style.backgroundColor; }
    R.chk.ruledChips = ruled();
    R.info.hlCells = qa('#resultsTable td[data-column][style*="background"]').length;
    R.info.ruledTd = hr !== null ? (function () { var c = cardOf(hr), t = c ? td(trOf(c), 'H_TEXT') : null; return t ? [t.getAttribute('style'), t.className, t.textContent] : null; })() : null;
    R.info.ruled = hr !== null && fdd(cardOf(hr), 'H_TEXT') ? fdd(cardOf(hr), 'H_TEXT').outerHTML.slice(0, 300) : hr;
    // +3 more: every value, the details not opened; kept across a redraw; Fewer: six again
    if (mb) mb.click(); await sleep(250);
    var d0b = fdd(cardOf(0), 'H_TEXT'), mb2 = d0b ? q('.pnb-cchips-more', d0b) : null;
    R.chk.moreOpens = chipsVis(d0b).length === 9 && !!mb2 && mb2.getAttribute('aria-expanded') === 'true' && moreWord(mb2) === '"Fewer"' && !detOpen();
    C().redraw(); await sleep(400);
    var d0c = fdd(cardOf(0), 'H_TEXT');
    R.chk.moreKept = chipsVis(d0c).length === 9;
    if (d0c && q('.pnb-cchips-more', d0c)) q('.pnb-cchips-more', d0c).click(); await sleep(250);
    R.chk.fewer = chipsVis(fdd(cardOf(0), 'H_TEXT')).length === 6;
    // a theme switch restyles in place: the chips keep the rule; their contrast on every theme
    var themes = window.__THEMES || [], cls0 = document.body.className, dt0 = document.body.getAttribute('data-theme'), dk = themes.filter(function (t) { return t.isDark; })[0];
    if (dk) { applyTheme(dk); await sleep(800); }
    R.chk.restyleKeeps = !!dk && ruled();
    var lowc = [], cx = chipEls(d2)[0];
    cx = chipEls(fdd(cardOf(2), 'H_TEXT'))[0];
    themes.forEach(function (t) { applyTheme(t); var f = cx ? fgOf(cx) : null, r = f ? ratio(f, bgOf(cx)) : 0; if (r < 4.5) lowc.push([t.id, +r.toFixed(2)]); });
    document.body.className = cls0; if (dt0 === null) document.body.removeAttribute('data-theme'); else document.body.setAttribute('data-theme', dt0);
    await sleep(700);
    R.info.contrast = { n: themes.length, low: lowc };
    R.chk.chipContrast = themes.length >= 10 && !!cx && lowc.length === 0;
    // the details window: every value, no +N more
    C().openDetails(cardOf(0)); await until(detOpen, 3000); await sleep(250);
    var dd0 = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="H_TEXT"]');
    R.chk.detAll = !!dd0 && dd0.classList.contains('is-chips') && chipsVis(dd0).length === 9 && !q('.pnb-cchips-more', dd0);
    C().closeDetails(); await sleep(250);
    // Find a value past the six: that card's chips show, the match marked on its chip
    if (FD()) {
      FD().open('Zeta'); await findSettle(); await findStep(false);
      var d0f = fdd(cardOf(0), 'H_TEXT'), zc = chipEls(d0f).filter(function (x) { return text(x) === 'Zeta, Quinn'; })[0];
      R.info.find = { st: FD()._state(), all: d0f && d0f.classList.contains('is-allchips'), zc: !!zc && vis(zc), n: hl('pnb-find').length + hl('pnb-find-cur').length };
      R.chk.findShows = !!zc && vis(zc) && d0f.classList.contains('is-allchips') && hl('pnb-find').concat(hl('pnb-find-cur')).some(function (r) { return zc.contains(rangeEl(r)); });
      if (FD().close) FD().close(); await sleep(300);
    }
    // Click to filter: a chip keeps the rows whose list holds that value (not "Smith, Joanne"); another value its cell's text
    document.body.classList.add('pnb-click-filter');
    var tgt = null;
    for (k = 5; k < 60 && !tgt; k++) tgt = chipEls(fdd(cardOf(k), 'H_TEXT')).filter(function (x) { return text(x) === 'Smith, Jo'; })[0] || null;
    var wantQ = window.PenumbraTiles && window.PenumbraTiles.strip ? window.PenumbraTiles.strip.itemCond('H_TEXT', 'dsemi', ['Smith, Jo']) : '?';
    var expect = F.filter(function (r) { return itemsOf(r.H_TEXT, ';').indexOf('Smith, Jo') >= 0; }).length;
    if (tgt) tgt.click();
    await until(function () { return q('#tableSearch').value === wantQ && shownRows().length > 0 && shownRows().length < 200; }, 6000); await sleep(500);
    var kept = shownRows(), has = kept.every(function (tr) { return itemsOf(F[rowIdx(tr)].H_TEXT, ';').indexOf('Smith, Jo') >= 0; });
    R.info.filter = { box: q('#tableSearch').value, want: wantQ, kept: kept.length, expect: expect, has: has, det: detOpen() };
    R.chk.chipFilters = !!tgt && q('#tableSearch').value === wantQ && kept.length === Math.min(expect, 200) && has && kept.map(rowIdx).indexOf(4) < 0 && !detOpen();
    await until(function () { return cards().length === kept.length; }, 4000); await sleep(200);
    var sv = fdd(cards()[0], 'V_STATUS'), sw0 = sv ? text(sv) : null;
    if (sv) sv.click(); await sleep(700);
    R.info.cell = { box: q('#tableSearch').value, v: sw0 };
    R.chk.cellStill = !!sw0 && q('#tableSearch').value === 'V_STATUS = //' + sw0 + '//';
    document.body.classList.remove('pnb-click-filter');
    await runSearch('');
  };
  // (cflt, 2026-11-01) Click to filter field by field, as the table has it: a column's own marks its values on the card
  // (pointer, underlined at rest, a hover) and in the details window, where a click filters and closes the window; no
  // other field filters (a click opens the details); the report's option marks every value but a link's, and its flip
  // redraws the marks
  function marked(el) { return !!el && el.classList.contains('is-cflt'); }
  // (cfsplit 4; the user: "In card detailed mode and table mode, right clicking on a split item does not offer filter or copy of
  // just that item") a chip right-clicked: Filter to / Exclude its value alone and its Copy first, the field's own after - on the
  // card (a ; list, a | list) and in the details window; none on a field of one value, nor on a plain one
  S.citem = async function () {
    await until(function () { return on() && cards().length > 0 && !!fdd(cardOf(0), 'H_TEXT') && !!fdd(cardOf(2), 'H_CODE'); }, 8000); await sleep(400);
    var FS = window.PenumbraTiles && window.PenumbraTiles.strip;
    function cond(col, id, vals, ex) { return (FS && FS.itemCond) ? FS.itemCond(col, id, vals, !!ex) : '(no strip lib)'; }
    function textMid(el) { var r = document.createRange(); r.selectNodeContents(el); var b = r.getClientRects()[0] || el.getBoundingClientRect(); return { x: Math.round(b.left + Math.min(b.width / 2, 20)), y: Math.round(b.top + b.height / 2) }; }
    function actsOf(p) { return p ? qa('.pnb-hm-item', p).map(function (i) { return i.getAttribute('data-act'); }) : []; }
    function labsOf(p) { return p ? qa('.pnb-hm-item .pnb-hm-label', p).map(function (i) { return i.textContent; }) : []; }
    function shut() { if (menu()) window.Penumbra.colMenu.close(); }
    async function lists(el) {
      var o = { f: [], fl: [], c: [], cl: [] };
      shut(); rclick(el, textMid(el)); await sleep(80);
      var fs = await openSub('filterMenu'); o.f = actsOf(fs); o.fl = labsOf(fs);
      shut(); await sleep(40); rclick(el, textMid(el)); await sleep(80);
      var cs = await openSub('copyMenu'); o.c = actsOf(cs); o.cl = labsOf(cs);
      shut(); await sleep(40);
      return o;
    }
    async function run(el, parent, act) {
      shut(); rclick(el, textMid(el)); await sleep(80);
      var s = await openSub(parent), it = s ? q('.pnb-hm-item[data-act="' + act + '"]', s) : null;
      if (it) it.click();
      await sleep(700);
      return !!it;
    }
    async function clear() { await runSearch(''); await until(function () { return cards().length > 0 && !q('#tableSearch').value; }, 6000); await sleep(300); }
    function lists0(tr, col, sep) { return itemsOf(tdText(tr, col), sep); }
    // card 0's names (nine), its second chip
    var c1 = chipEls(fdd(cardOf(0), 'H_TEXT'))[1], v = c1 ? text(c1) : null;
    var L = c1 ? await lists(c1) : { f: [], fl: [], c: [], cl: [] };
    R.info.lists = L; R.info.v = v;
    R.chk.chipMenu = !!v && L.f.slice(0, 4).join() === 'itemFilter,itemExclude,cellFilter,cellExclude' && L.fl[0] === 'Filter to "' + v + '"' && L.fl[1] === 'Exclude "' + v + '"';
    R.chk.chipCopy = L.c.slice(0, 2).join() === 'itemCopy,cellCopy' && L.cl[0] === v;
    // Filter to it: the cards whose list holds it
    if (c1) await run(c1, 'filterMenu', 'itemFilter');
    await until(function () { return q('#tableSearch').value !== ''; }, 3000); await sleep(400);
    var s1 = q('#tableSearch').value, sr = shownRows();
    R.info.f = { s1: s1, rows: sr.length, cards: cards().length };
    R.chk.chipFilterRuns = !!v && s1 === cond('H_TEXT', 'dsemi', [v]) && sr.length > 0 && sr.length < 200 && sr.every(function (tr) { return lists0(tr, 'H_TEXT', ';').indexOf(v) >= 0; }) && same(cardRows(), sr.map(rowIdx));
    await clear();
    // Exclude it: the cards whose list does not hold it
    c1 = chipEls(fdd(cardOf(0), 'H_TEXT'))[1];
    if (c1) await run(c1, 'filterMenu', 'itemExclude');
    await until(function () { return q('#tableSearch').value !== ''; }, 3000); await sleep(400);
    var s2 = q('#tableSearch').value, sx = shownRows();
    R.info.x = { s2: s2, rows: sx.length };
    R.chk.chipExcludeRuns = !!v && s2 === cond('H_TEXT', 'dsemi', [v], true) && sx.length > 0 && sx.every(function (tr) { return lists0(tr, 'H_TEXT', ';').indexOf(v) < 0; });
    await clear();
    // Copy it: the value alone
    var copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { copied = t; return Promise.resolve(); } } }); } catch (e) { }
    c1 = chipEls(fdd(cardOf(0), 'H_TEXT'))[1];
    if (c1) await run(c1, 'copyMenu', 'itemCopy');
    R.chk.chipCopyRuns = !!v && copied === v;
    R.info.copied = copied;
    // a | list: card 2's codes, its second
    var pc = chipEls(fdd(cardOf(2), 'H_CODE'))[1], pv = pc ? text(pc) : null, Lp = pc ? await lists(pc) : { f: [], fl: [] };
    if (pc) await run(pc, 'filterMenu', 'itemFilter');
    await until(function () { return q('#tableSearch').value !== ''; }, 3000); await sleep(400);
    R.info.pipe = { pv: pv, f: Lp.f, fl: Lp.fl, box: q('#tableSearch').value };
    R.chk.pipeChip = !!pv && Lp.f[0] === 'itemFilter' && Lp.fl[0] === 'Filter to "' + pv + '"' && q('#tableSearch').value === cond('H_CODE', 'dpipe', [pv]);
    await clear();
    // the details window: a chip past the card's six
    C().openDetails(cardOf(0)); await until(detOpen, 3000); await sleep(250);
    var dch = chipEls(q('#pnbCardDetails .pnb-cdet-fields dd[data-col="H_TEXT"]')), d7 = dch.length > 6 ? dch[6] : null, dv = d7 ? text(d7) : null;
    var Ld = d7 ? await lists(d7) : { f: [], fl: [], c: [], cl: [] };
    R.info.det = { dv: dv, n: dch.length, L: Ld, open: detOpen() };
    R.chk.detChip = !!dv && Ld.f.slice(0, 2).join() === 'itemFilter,itemExclude' && Ld.fl[0] === 'Filter to "' + dv + '"' && Ld.c[0] === 'itemCopy' && Ld.cl[0] === dv && detOpen();
    C().closeDetails(); await sleep(200);
    // none: a field of one value (card 2's names: Kumar, Ravi), a plain field (V_STATUS)
    var o2 = chipEls(fdd(cardOf(2), 'H_TEXT'))[0], Lo = o2 ? await lists(o2) : { f: ['x'], c: [] };
    R.chk.oneChipNone = !!o2 && Lo.f.indexOf('itemFilter') < 0 && Lo.f.indexOf('cellFilter') === 0 && Lo.c.indexOf('itemCopy') < 0;
    var st = fdd(cardOf(0), 'V_STATUS'), Ls = st ? await lists(st) : { f: ['x'], c: [] };
    R.chk.pillNone = !!st && Ls.f.indexOf('itemFilter') < 0 && Ls.f.indexOf('cellFilter') === 0 && Ls.c.indexOf('itemCopy') < 0;
    R.info.none = { one: Lo, st: Ls };
  };
  S.cflt = async function () {
    await until(function () { return on() && cards().length > 0 && !!fdd(cardOf(0), 'V_STATUS') && !!fdd(cardOf(0), 'H_TEXT'); }, 8000); await sleep(400);
    R.chk.noneOff = qa('#pnbCardsHost .is-cflt').length === 0;
    window.Penumbra.setColOpt('V_STATUS', 'filter', true);
    await until(function () { return marked(fdd(cardOf(0), 'V_STATUS')); }, 4000); await sleep(300);
    var sd = fdd(cardOf(0), 'V_STATUS'), hd = fdd(cardOf(0), 'H_TEXT'), cs = sd ? getComputedStyle(sd) : null;
    R.info.col = { cls: sd && sd.className, title: sd && sd.title, cur: cs && cs.cursor, dec: cs && cs.textDecorationLine, other: hd && hd.className };
    R.chk.colMarked = marked(sd) && sd.classList.contains('is-cfltcol') && sd.title === 'Click to filter to this value';
    R.chk.colPointer = !!cs && cs.cursor === 'pointer';
    R.chk.colAtRest = !!cs && /underline/.test(cs.textDecorationLine);
    R.chk.colOnly = !!hd && !marked(hd) && qa('#pnbCardsHost .pnb-card-val.is-cflt').every(function (v) { return v.getAttribute('data-col') === 'V_STATUS'; });
    // another field's click opens the details, as before
    var hc = hd ? q('.pnb-cchip', hd) : null; if (hc) hc.click();
    await until(detOpen, 3000); await sleep(250);
    R.chk.otherOpens = detOpen() && q('#tableSearch').value === '';
    var dsd = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_STATUS"]'), dother = qa('#pnbCardDetails .pnb-cdet-fields dd').filter(function (d) { return !marked(d) && text(d) && !d.querySelector('a, button'); })[0];
    var dcs = dsd ? getComputedStyle(dsd) : null;
    R.info.det = { cls: dsd && dsd.className, cur: dcs && dcs.cursor, other: dother && dother.getAttribute('data-col') };
    R.chk.detMarked = marked(dsd) && !!dcs && dcs.cursor === 'pointer';
    if (dother) dother.click(); await sleep(400);
    R.chk.detOtherStays = !!dother && detOpen() && q('#tableSearch').value === '';
    var sv = text(dsd);
    if (dsd) dsd.click();
    await until(function () { return !detOpen() && q('#tableSearch').value !== ''; }, 4000); await sleep(500);
    R.info.detFilter = { box: q('#tableSearch').value, v: sv, open: detOpen() };
    R.chk.detFilters = !!sv && q('#tableSearch').value === 'V_STATUS = //' + sv + '//' && !detOpen() && shownRows().length > 0 && shownRows().every(function (tr) { return tdText(tr, 'V_STATUS') === sv; });
    await runSearch('');
    window.Penumbra.setColOpt('V_STATUS', 'filter', false);
    await until(function () { return !marked(fdd(cardOf(0), 'V_STATUS')); }, 4000); await sleep(300);
    R.chk.colOffClears = qa('#pnbCardsHost .is-cflt').length === 0;
    // the report's option: every value but a link's, the chips' own hover; off again: none
    document.body.classList.add('pnb-click-filter');
    await until(function () { return marked(fdd(cardOf(0), 'H_TEXT')); }, 4000); await sleep(300);
    var ah = fdd(cardOf(0), 'H_TEXT'), as = fdd(cardOf(0), 'V_STATUS');
    R.info.all = { h: ah && ah.className, ht: ah && ah.title, s: as && as.className };
    R.chk.allMarked = marked(ah) && marked(as) && !as.classList.contains('is-cfltcol') && ah.title === 'Click a value to filter to it';
    C().openDetails(cardOf(0)); await until(detOpen, 3000); await sleep(250);
    var lk = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_LINK"]'), ds = q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_STATUS"]');
    R.info.link = { cls: lk && lk.className, a: !!(lk && lk.querySelector('a')) };
    R.chk.linkUnmarked = !!lk && !!lk.querySelector('a') && !marked(lk) && marked(ds);
    C().closeDetails(); await sleep(200);
    document.body.classList.remove('pnb-click-filter');
    await until(function () { return !marked(fdd(cardOf(0), 'H_TEXT')); }, 4000); await sleep(300);
    R.chk.allOffClears = qa('#pnbCardsHost .is-cflt').length === 0;
  };

  (async function () {
    // a scenario's own exception (on live: no switch, no host) is reported apart from the PAGE's errors
    // ---- (cdens, 2026-11-01) density moves the cards' type and room, as it moves the table's: every card size, the board's
  // lane heads; the two card dialogs' caps the same size on screen at every density; the board refit after a switch
  var DENS = ['standard', 'compact', 'easy-read'];
  async function setDens(d) {   // the Settings panel's own list (main.js applyDensity), as a viewer switches it
    var s = q('#spDensitySelector'); if (dens0 === null) dens0 = s.value; s.value = d; s.dispatchEvent(new Event('change', { bubbles: true }));
    await until(function () { var b = document.body.classList; return d === 'standard' ? !b.contains('density-compact') && !b.contains('density-easy-read') : b.contains('density-' + d); }, 3000);
    await sleep(800);   // applyDensity's 100 ms re-measure, the cards' 250 ms restyle, its clip / board read
  }
  var dens0 = null;   // the list's value before a scenario switched it (put back after: the pref is stored)
  function densBack() { var s = q('#spDensitySelector'); if (s && dens0 !== null) { s.value = dens0; s.dispatchEvent(new Event('change', { bubbles: true })); } }
  function px(el, p) { return el ? parseFloat(getComputedStyle(el)[p]) : null; }
  function cardLook() {
    var c = cards()[0];
    return { card: px(c, 'fontSize'), pad: px(c, 'paddingTop'), gap: px(c, 'rowGap'), title: px(q('.pnb-card-title', c), 'fontSize'), big: px(q('.pnb-card-big', c), 'fontSize'),
      fields: px(q('.pnb-card-fields', c), 'fontSize'), pill: px(q('.pnb-card-pill', c), 'fontSize'), fam: getComputedStyle(c).fontFamily, td: px(q('#resultsTable tbody td'), 'fontSize') };
  }
  function rising(a, b, c) { return a !== null && b !== null && c !== null && a < b && b < c; }
  function overlaps() {   // two cards of one grid drawn over each other (a pack that missed the new heights)
    var n = 0;
    qa('#pnbCardsHost .pnb-cards-grid').forEach(function (g) {
      var rs = qa(':scope > .pnb-card', g).map(function (c) { return c.getBoundingClientRect(); });
      for (var i = 0; i < rs.length; i++) for (var j = i + 1; j < rs.length; j++) {
        var a = rs[i], b = rs[j];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n++;
      }
    });
    return n;
  }
  function capOnScreen(box) {   // the box's caps in screen px (density.css zooms the box itself)
    var z = box.currentCSSZoom || 1, s = getComputedStyle(box);
    return { h: parseFloat(s.maxHeight) * z, w: parseFloat(s.maxWidth) * z, z: z };
  }
  async function dlgCaps() {   // { det: {h, w, z}, cfg: {h, w, z} } at the density shown
    var out = {};
    C().openDetails(); await until(function () { return !!C().details && C().details().open; }, 3000); await sleep(150);
    out.det = capOnScreen(q('#pnbCardDetails .pnb-cdet-box')); out.detRect = q('#pnbCardDetails .pnb-cdet-box').getBoundingClientRect().width;
    C().closeDetails(); await sleep(150);
    C().openConfig(); await until(cfgShown, 3000); await sleep(150);
    out.cfg = capOnScreen(q('#pnbCardsConfig .pnb-ccfg-box')); out.cfgRect = q('#pnbCardsConfig .pnb-ccfg-box').getBoundingClientRect().width;
    C().closeConfig(); await sleep(150);
    return out;
  }
  S.cdens = async function () {
    await until(function () { return on() && cards().length > 0; }, 6000); await sleep(200);
    var sizes = C().sizes(), M = {}, D = {}, ov = {};
    for (var i = 0; i < DENS.length; i++) {
      await setDens(DENS[i]);
      for (var k = 0; k < sizes.length; k++) {
        C().setSize(sizes[k]); await until(function () { return C().size() === sizes[k] && cards().length > 0; }, 3000); await sleep(250);
        M[sizes[k] + '/' + DENS[i]] = cardLook();
        if (sizes[k] === 'standard') ov[DENS[i]] = overlaps();
      }
      C().setSize('standard'); await sleep(250);
      D[DENS[i]] = await dlgCaps();
    }
    await setDens('standard'); await sleep(200);
    var back = cardLook();
    R.info.looks = M; R.info.dlg = D; R.info.overlaps = ov; R.info.win = { w: window.innerWidth, h: window.innerHeight };
    function all(f) { return sizes.every(function (z) { return f(M[z + '/standard'], M[z + '/compact'], M[z + '/easy-read'], z); }); }
    R.chk.tableFollows = rising(M['standard/compact'].td, M['standard/standard'].td, M['standard/easy-read'].td);   // (the density switch itself works)
    R.chk.typeFollows = all(function (s, c, e) { return rising(c.card, s.card, e.card) && rising(c.title, s.title, e.title) && rising(c.big, s.big, e.big); })
      && DENS.every(function (d) { return ['card', 'title', 'big'].every(function (p) { return M['compact/' + d][p] < M['standard/' + d][p] && rising(M['standard/' + d][p], M['large/' + d][p], M['xl/' + d][p]); }); });   // the sizes' ladder at every density
    R.chk.fieldsFollow = all(function (s, c, e, z) { return z === 'compact' ? s.fields === null : rising(c.fields, s.fields, e.fields); })   // (the Compact size shows no fields)
      && DENS.every(function (d) { return rising(M['standard/' + d].fields, M['large/' + d].fields, M['xl/' + d].fields); });   // and each density keeps the sizes' ladder
    R.chk.roomFollows = all(function (s, c, e) { return rising(c.pad, s.pad, e.pad) && rising(c.gap, s.gap, e.gap); });
    R.chk.easyVerdana = /georgia/i.test(M['standard/easy-read'].fam) && !/georgia/i.test(M['standard/standard'].fam);
    R.chk.backToStandard = JSON.stringify(back) === JSON.stringify(M['standard/standard']);
    R.chk.noOverlap = ov.standard === 0 && ov.compact === 0 && ov['easy-read'] === 0;
    var H = window.innerHeight * 0.9, W = window.innerWidth * 0.95;
    function capOk(x) { return Math.abs(x.h - H) <= 1.5 && Math.abs(x.w - W) <= 1.5; }
    R.chk.dlgStandard = capOk(D.standard.det) && capOk(D.standard.cfg);
    R.chk.dlgCapsScreen = ['compact', 'easy-read'].every(function (d) { return capOk(D[d].det) && capOk(D[d].cfg) && Math.abs(D[d].det.z - (d === 'compact' ? 0.9 : 1.15)) < 0.01; });
    densBack();
  };
  S.cdensph = async function () {   // a phone: the details and Configure cards sheets fill the screen's width at every density, never past it (a guard: a percentage holds them)
    await until(function () { return on() && cards().length > 0; }, 6000); await sleep(200);
    var W = window.innerWidth, D = {};
    for (var i = 0; i < DENS.length; i++) { await setDens(DENS[i]); D[DENS[i]] = await dlgCaps(); }
    await setDens('standard');
    R.info.dlg = D; R.info.w = W;
    var cw = document.documentElement.clientWidth;   // (as cdetph: the harness page keeps a scrollbar, the sheet fills the viewport beside it)
    function fits(x) { return x.detRect <= W + 1 && x.detRect >= cw - 2 && x.cfgRect <= W + 1 && x.cfgRect >= cw - 2 && x.det.h === 100 * x.det.z && x.cfg.h === 100 * x.cfg.z; }   // (max-height 100%: the screen's height)
    R.chk.sheetStandard = fits(D.standard);
    R.chk.sheetFits = fits(D.compact) && fits(D['easy-read']);
    densBack();
  };
  S.gdens = async function () {   // a board: its lane heads follow; after a switch the lanes reach the status bar again, the page never scrolls
    await until(function () { return on() && lanes().length > 1; }, 10000); await sleep(600);
    var de = document.documentElement, L = {};
    function look() { var hd = q('#pnbCardsHost .pnb-cards-lane > .pnb-cards-lanehead'); return { head: px(hd, 'fontSize'), card: px(laneCards(lanes()[0])[0], 'fontSize'), h: C().boardH(), over: de.scrollHeight - de.clientHeight, lanePx: Math.round(lanes()[0].getBoundingClientRect().height) }; }
    L.start = look();
    for (var i = 1; i < DENS.length; i++) { await setDens(DENS[i]); L[DENS[i]] = look(); }
    await setDens('standard'); L.standard = look();
    R.info.board = L;
    R.chk.laneHeadFollows = rising(L.compact.head, L.standard.head, L['easy-read'].head) && rising(L.compact.card, L.standard.card, L['easy-read'].card);
    R.chk.pageFits = L.compact.over <= 1 && L['easy-read'].over <= 1 && L.standard.over <= 1;
    R.chk.boardRefit = L.compact.h > L.start.h && L['easy-read'].h < L.start.h;   // Compact's shorter bar above gives the lanes its room, Easy Read's taller one takes it
    R.chk.boardBack = Math.abs(L.standard.h - L.start.h) <= 1;
    densBack();
  };
  // ---- (cdpack, 2026-11-01, the user: Compact cards at Compact density stood far apart, rows not lined up) the packed grid
  // keeps no row gap at any size x density: in each column a card sits its gap (the margin) under the one above, no more
  function packHoles() {   // { rowGap (the largest computed), worst (px past the gap between two cards of a column), cards }
    var out = { rowGap: 0, worst: 0, cards: 0 };
    qa('#pnbCardsHost .pnb-cards-grid').forEach(function (g) {
      var cs = getComputedStyle(g), gap = parseFloat(cs.columnGap) || 0, cols = {};
      out.rowGap = Math.max(out.rowGap, parseFloat(cs.rowGap) || 0);
      qa(':scope > .pnb-card', g).forEach(function (c) { var r = c.getBoundingClientRect(), k = Math.round(r.left); (cols[k] = cols[k] || []).push(r); out.cards++; });
      Object.keys(cols).forEach(function (k) {
        var rs = cols[k].sort(function (a, b) { return a.top - b.top; });
        for (var i = 1; i < rs.length; i++) out.worst = Math.max(out.worst, Math.round(rs[i].top - rs[i - 1].bottom - gap));
      });
    });
    return out;
  }
  S.cdpack = async function () {
    await until(function () { return on() && cards().length > 0; }, 6000); await sleep(200);
    var sizes = C().sizes(), P = {};
    for (var i = 0; i < DENS.length; i++) {
      await setDens(DENS[i]);
      for (var k = 0; k < sizes.length; k++) {
        C().setSize(sizes[k]); await until(function () { return C().size() === sizes[k] && cards().length > 0; }, 3000); await sleep(400);
        P[sizes[k] + '/' + DENS[i]] = packHoles();
      }
    }
    C().setSize('standard'); await setDens('standard');
    R.info.pack = P;
    function tight(x) { return !!x && x.cards > 1 && host().classList.contains('is-packed') && x.rowGap === 0 && x.worst <= 3; }   // (a span rounds up to the next 2px row)
    R.chk.standardTight = DENS.every(function (d) { return tight(P['standard/' + d]); }) && sizes.every(function (z) { return tight(P[z + '/standard']); });   // (holds on live: no density rule outranked these)
    R.chk.compactTight = tight(P['compact/compact']);   // the user's case
    R.chk.everyTight = Object.keys(P).every(function (z) { return tight(P[z]); });
    densBack();
  };
  // ---- (ccopy, 2026-11-05, the user: Copy Table As-Is "still copies table format" in cards mode) ----
  // Copy As-Is while cards show copies the cards, through the Copy dialog's own button: the option's label and note say
  // so; the clipboard gets text/html alone (as the table's copy), the email's card layout over EVERY row the search
  // keeps (25 a page here: 300 cards), in the table's order, the other pages' lazy cells filled and their rules worn,
  // three a row at the size shown; the toast counts them; the screen is left as it was; a search's rows; the cut in the
  // copy's words; nothing to copy said so; the table showing copies the table with its own words (guards: as on live)
  function ccStub() {
    window.__ccClip = []; window.__ccTypes = [];
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: function (t) { window.__ccClip.push({ text: String(t) }); return Promise.resolve(); },
      write: function (items) {
        var it = items && items[0];
        window.__ccTypes.push(it && it.types ? Array.prototype.slice.call(it.types) : null);
        return it.getType('text/html').then(function (b) { return b.text(); }).then(function (t) { window.__ccClip.push({ html: t }); });
      } } }); } catch (e) { R.info.stubErr = String(e); }
  }
  function ccWords() {   // the As-Is option's label and the note shown, read by place (live's markup has no ids)
    var r = q('input[name="copyFormat"][value="html"]'), lab = r ? r.closest('label') : null;
    return { label: lab ? text(q('strong', lab)) : null, notes: lab ? qa('small', lab).filter(vis).map(text) : [] };
  }
  function ccSaid(rx) { return rx.test(document.body.innerText || ''); }
  async function ccCopy() {
    var n0 = window.__ccClip.length;
    q('#copyActionsBtn').click();
    await until(function () { var d = q('#copyActionsLightbox'); return !!d && d.style.display !== 'none' && vis(q('#confirmCopyBtn')); }, 4000); await sleep(200);
    var o = ccWords(), r = q('input[name="copyFormat"][value="html"]');
    o.htmlGreyed = !!r && r.disabled && vis(q('#confirmCopyBtn'));   // (2026-11-29) apibatch5 #36: greyed in an open dialog on an empty result
    if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    q('#confirmCopyBtn').click();
    await until(function () { return window.__ccClip.length > n0 || ccSaid(/no visible (cards|rows) to copy|There is no data to copy/); }, 8000); await sleep(300);
    o.html = window.__ccClip.length > n0 ? (window.__ccClip[window.__ccClip.length - 1].html || null) : null;
    o.types = window.__ccClip.length > n0 ? window.__ccTypes[window.__ccTypes.length - 1] : null;
    await until(function () { var d = q('#copyActionsLightbox'); return !d || d.style.display === 'none'; }, 3000); await sleep(100);
    return o;
  }
  function ccKept() { return qa('#resultsTable > tbody > tr').filter(function (tr) { return !tr.classList.contains('search-hidden'); }); }
  function ccTitle(c) { return c && c.firstElementChild ? c.firstElementChild.textContent.replace(/\s+/g, ' ').trim() : null; }
  function ccBig(c) { var s = c ? c.querySelector('span[style*="font-size:19px"]') : null; return s ? s.textContent.trim() : ''; }
  S.ccopy = async function () {
    await until(function () { return on() && cards().length === 25; }, 8000); await sleep(400);
    ccStub();
    var kept = ccKept(), lazy0 = kept.slice(25).filter(function (tr) { return !!tr.querySelector('td[data-pnb-lazy]'); }).length;
    var pi0 = text(q('#pageInfo')), h0 = host().innerHTML.length;
    var o1 = await ccCopy(), b1 = mailBox(o1.html), cs1 = mailCards(b1);
    kept = ccKept();
    R.info.c1 = { label: o1.label, notes: o1.notes, types: o1.types, n: [cs1.length, kept.length, cards().length], lazy0: lazy0, head: (o1.html || '').slice(0, 300) };
    R.chk.noteCards = o1.label === 'Copy Cards As-Is (HTML)' && o1.notes.length === 1 && /^Cards show, so this copies the cards: every page, at the card size shown, laid out as an emailed report shows them\. Best for pasting into email and documents\. For Excel, use Copy Table as TSV\.$/.test(o1.notes[0]);
    R.chk.htmlOnly = same(o1.types, ['text/html', 'text/plain']);
    R.chk.copiedCards = cs1.length > 0 && !b1.querySelector('thead, th, #resultsTable') && !/<button|<svg|<script|<input/i.test(o1.html || '');
    R.chk.allPages = kept.length === 300 && cs1.length === 300 && cards().length === 25;
    R.chk.inOrder = cs1.length === kept.length && cs1.every(function (c, i) { return ccTitle(c) === text(td(kept[i], 'V_NAME')); });
    var bigs = cs1.map(ccBig), want = kept.map(function (tr) { return text(td(tr, 'H_AMT')) || ''; });
    R.info.big = { off: bigs.slice(25).filter(Boolean).length, want: want.slice(25).filter(Boolean).length, first: bigs.slice(24, 28), wantFirst: want.slice(24, 28) };
    R.chk.offPageFilled = cs1.length === kept.length && same(bigs, want) && bigs.slice(25).filter(Boolean).length > 200
      && cs1.slice(25).every(function (c, k) { var t = ccTitle(c); return !!t && t !== '(blank)' && t === text(td(kept[25 + k], 'V_NAME')); });   // the other pages' titles too (lazy cells)
    var kc = -1; kept.forEach(function (tr, i) { if (kc < 0 && i >= 25 && text(td(tr, 'V_STATUS')) === 'Closed') kc = i; });
    var pill = kc >= 0 && cs1[kc] ? cs1[kc].querySelector('span[style*="border-radius:10px"]') : null;
    R.info.pill = [kc, pill ? pill.getAttribute('style') : null];
    R.chk.offPageRuled = !!pill && text(pill) === 'Closed' && pill.style.backgroundColor === 'rgb(255, 235, 238)' && pill.style.color === 'rgb(198, 40, 40)';
    R.chk.sizeShown = cs1.length > 0 && cs1.every(function (c) { return c.parentNode.parentNode.children.length === 3; });
    R.chk.toastCards = ccSaid(/SUCCESS: Copied 300 cards to the clipboard\./);
    R.chk.screenSame = cards().length === 25 && text(q('#pageInfo')) === pi0 && host().innerHTML.length === h0 && !!o1.html;
    // the cut, in the copy's words (the email keeps its own)
    var hc = (C().copyHtml ? C().copyHtml({ budget: 6000 }) : null) || '', mc = C().mail ? C().mail() : null;
    R.info.cut = [mc && mc.shown, mc && mc.total, hc.slice(-300)];
    R.chk.cutWords = !!mc && mc.truncated && mc.copy === true && mc.total === 300 && /Showing \d+ of 300 cards - [\d,]+ cards were left out to keep this copy under the size limit\./.test(hc) && hc.indexOf('this email') < 0;
    // a search's rows: every one it keeps, on every page
    await runSearch('Closed'); await until(function () { return on() && cards().length > 0; }, 4000); await sleep(300);
    var kept2 = ccKept(), o2 = await ccCopy(), cs2 = mailCards(mailBox(o2.html));
    R.info.c2 = [kept2.length, cs2.length];
    R.chk.searchKept = kept2.length > 25 && kept2.length < 300 && cs2.length === kept2.length && cs2.every(function (c, i) { return ccTitle(c) === text(td(kept2[i], 'V_NAME')); })
      && ccSaid(new RegExp('SUCCESS: Copied ' + kept2.length + ' cards to the clipboard\\.'));
    // nothing kept: said so, nothing written
    await runSearch('zzqx-no-such-row'); await sleep(300);
    var o3 = await ccCopy();
    R.info.c3 = [ccKept().length, on(), !!o3.html, o3.htmlGreyed, ccSaid(/NOTICE: There are no visible cards to copy\./), ccSaid(/ERROR: There is no data to copy\./)];
    // (2026-11-29) apibatch5 ebdd942 (#36, 2026-11-24): a saved report's Copy dialog now OPENS on an empty result, its row
    // formats greyed ("There is no data to copy.") and the API option picked; a greyed format confirmed anyway says
    // "ERROR: There is no data to copy." (main.js _pnbConfirmCopy). Either way: said so, nothing written.
    R.chk.emptyNotice = ccKept().length === 0 && !o3.html && (o3.htmlGreyed ? ccSaid(/ERROR: There is no data to copy\./) : ccSaid(/NOTICE: There are no visible cards to copy\./));
    await runSearch(''); await until(function () { return on() && cards().length === 25; }, 4000); await sleep(300);
    // the table showing: its own words and its own copy (guards: as on live)
    await pickView('table');
    var o4 = await ccCopy(), b4 = mailBox(o4.html);
    R.info.c4 = { label: o4.label, notes: o4.notes, head: (o4.html || '').slice(0, 200) };
    R.chk.tableWords = o4.label === 'Copy Table As-Is (HTML)' && o4.notes.length === 1 && /^WYSIWYG copy\./.test(o4.notes[0]);
    R.chk.tableStill = /<table/i.test(o4.html || '') && !!b4.querySelector('th') && mailCards(b4).length === 0 && ccSaid(/SUCCESS: Copied table to clipboard\./);
  };
  // grouped: every group's heading (a collapsed one's alone), the open groups' cards under theirs; every group collapsed:
  // the headings, said so
  S.gcopy = async function () {
    await until(function () { return on() && qa('#groupedResultsContainer .group-wrapper.group-leaf').length > 2; }, 8000); await sleep(500);
    ccStub();
    function leaves() { return qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !w.classList.contains('search-hidden') && w.style.display !== 'none'; }); }
    function rowsOf(w) { return qa(':scope > .group-content > table > tbody > tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); }); }
    async function foldTo(openN) {
      var L = leaves();
      for (var k = 0; k < L.length; k++) { var want = k < openN, hd = L[k].querySelector(':scope > .group-header'); if (L[k].classList.contains('open') !== want && hd) { hd.click(); await sleep(250); } }
      await sleep(400);
    }
    await foldTo(2);
    var L = leaves(), openRows = 0;
    L.forEach(function (w) { if (w.classList.contains('open')) openRows += rowsOf(w).length; });
    var o = await ccCopy(), b = mailBox(o.html), heads = qa('div[style*="border-radius:6px"]', b), cs = mailCards(b);
    function nm(w) { var g = w.querySelector(':scope > .group-header .group-name'); return g ? g.textContent.replace(/\s+/g, ' ').trim() : ''; }
    R.info.g = { label: o.label, n: [L.length, heads.length, openRows, cs.length], h0: heads[0] ? heads[0].textContent : null, l0: L[0] ? nm(L[0]) : null };
    R.chk.noteCards = o.label === 'Copy Cards As-Is (HTML)' && o.notes.length === 1 && /^Cards show, so this copies the cards/.test(o.notes[0]);
    R.chk.grpHeads = L.length > 2 && heads.length === L.length && !!L[0] && heads[0].textContent.indexOf(nm(L[0])) >= 0;
    R.chk.grpCards = openRows > 0 && cs.length === openRows;
    R.chk.grpToast = ccSaid(new RegExp('SUCCESS: Copied ' + openRows + ' cards? to the clipboard\\.'));
    await foldTo(0);
    var o2 = await ccCopy(), b2 = mailBox(o2.html), heads2 = qa('div[style*="border-radius:6px"]', b2);
    R.info.g2 = [leaves().length, heads2.length, mailCards(b2).length];
    R.chk.allFolded = heads2.length === leaves().length && mailCards(b2).length === 0 && ccSaid(/SUCCESS: Copied the group headings to the clipboard \(every group is collapsed\)\./);
  };
  // (pvcopy, 2026-11-05, the user: "the cards arent copied as cards when in a pivot view") a pivot's tiles copy as cards:
  // the As-Is option says so (the tiles' own note), text/html alone, a mail card per tile drawn in the tiles' order (the
  // Grand Total last), a tile's big number and field labels carried, mail-safe (no class, no var(), no definition list,
  // no data- attribute), the toast counts them
  S.pcopy = async function () {
    await until(function () { return on() && cards().length > 1; }, 8000); await sleep(400);
    ccStub();
    var tiles = cards(), titles = tiles.map(function (c) { return text(q('.pnb-card-title', c)); });
    var o = await ccCopy(), b = mailBox(o.html), cs = mailCards(b), t0 = tiles[0], c0 = cs[0];
    var dts = qa('.pnb-card-pvfields dt', t0), dds = qa('.pnb-card-pvfields dd', t0), tl = [];
    for (var i = 0; i < dds.length; i++) if (text(dds[i])) tl.push(dts[i] ? text(dts[i]) : '');
    var ml = c0 ? qa('td[style*="white-space:nowrap"]', c0).map(text) : [];
    R.info.p = { label: o.label, notes: o.notes, tiles: tiles.length, cards: cs.length, first: [titles[0], ccTitle(c0)], last: [titles[titles.length - 1], cs.length ? ccTitle(cs[cs.length - 1]) : null],
                 big: [t0 ? text(q('.pnb-card-bigval', t0)) : null, ccBig(c0)], labels: [tl, ml], head: (o.html || '').slice(0, 160) };
    R.chk.tilesWords = o.label === 'Copy Cards As-Is (HTML)' && o.notes.length === 1 && /^Tiles show, so this copies the tiles as cards: every tile, at the card size shown, the Grand Total last\./.test(o.notes[0]);
    R.chk.tilesCards = tiles.length > 2 && cs.length === tiles.length && cs.every(function (c, k) { return ccTitle(c) === titles[k]; });
    R.chk.tilesTotalLast = tiles.length > 0 && tiles[tiles.length - 1].classList.contains('is-total') && /Grand Total/.test(cs.length ? ccTitle(cs[cs.length - 1]) : '');
    R.chk.tilesParts = !!c0 && ccBig(c0) !== '' && ccBig(c0) === text(q('.pnb-card-bigval', t0)) && tl.length > 0 && JSON.stringify(tl) === JSON.stringify(ml);
    R.chk.tilesMailSafe = cs.length > 0 && !/\sclass=/.test(o.html) && o.html.indexOf('var(--') < 0 && !/<dl[\s>]/i.test(o.html) && !/\sdata-/.test(o.html);
    R.chk.tilesHtmlOnly = JSON.stringify(o.types) === JSON.stringify(['text/html', 'text/plain']);
    R.chk.tilesToast = cs.length > 0 && ccSaid(new RegExp('SUCCESS: Copied ' + cs.length + ' cards to the clipboard\\.'));
  };
  // (pvsched, 2026-11-05, the user: "Email + PDF tiles") over a pivot's tiles the Save records the tiles drawn - their
  // size and the setup (here the report's: N the big number, the parent pill, Amt's bar, Amt and Mean, no labels) - for
  // the scheduled email; never the cards' slots (sent)
  S.pvsave = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, v = C.savedView ? C.savedView() : null, t = v && v.tiles;
    R.info.v = v;
    R.chk.tilesSaved = !!v && v.open === 1 && !v.sent && !!t && t.size === 'standard' && t.big === 'N' && t.pill === 'parent' && t.bar === 'Amt'
      && same(t.fields, ['Amt', 'Mean']) && t.nolabels === 1;
  };
  // (pvsched) the tiles on screen with the rows and the pivot they came from: the kit's parity check (PNB_DUMP) runs the
  // server's tiles (penumbra_cards_email.php over generate_pivot_html) on the same and compares them part by part
  function ptDump() {
    var st = window.__STORED || {}, pv = st.pivot || null, F = window.__rowsFixture || [], keep = {};
    if (pv) [].concat(pv.rows || [], pv.cols || [], [pv.vals], pv.aggColOverrides || []).forEach(function (f) { if (f) keep[f] = 1; });
    var rows = F.map(function (r) { var o = {}; Object.keys(keep).forEach(function (k) { o[k] = r[k] == null ? '' : String(r[k]); }); return o; });
    function tx(el) { return el ? (text(el) || '') : ''; }
    var tiles = cards().map(function (c) {
      var dl = q('.pnb-card-pvfields', c), dts = dl ? qa('dt', dl) : [], dds = dl ? qa('dd', dl) : [], mt = q('.pnb-card-meter > i', c);
      return { title: tx(q('.pnb-card-title', c)), sub: tx(q('.pnb-card-sub', c)), pill: tx(q('.pnb-card-pill', c)), big: tx(q('.pnb-card-bigval', c)), label: tx(q('.pnb-card-big > small', c)),
               bar: mt ? Math.round(parseFloat(mt.style.width) || 0) : null, fields: dds.map(function (d, k) { return (dts[k] ? tx(dts[k]) : '') + '=' + tx(d); }), total: c.classList.contains('is-total') };
    });
    var vo = (st.viewOptions && st.viewOptions.cards) || {};
    return { pivot: pv, setup: vo.pivot || null, rows: rows, tiles: tiles };
  }
  S.ptpar = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var d = ptDump(); R.info.par = d;
    R.chk.dumped = d.tiles.length > 2 && d.rows.length > 0 && !!d.pivot;
  };
  S.ptpar2 = S.ptpar;
  // (pvmail, 2026-11-05, the user: "Yes, email tiles too") the Email Report's body over a pivot's tiles: the cards
  // (mailable; emailable stays false - the saved view and a pivot's scheduled email are the table's), every tile in order
  // with the Grand Total last, counted as an email (not a copy), the size asked, the email's own cut words
  S.pmailt = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, tiles = cards(), titles = tiles.map(function (c) { return text(q('.pnb-card-title', c)); });
    var html = C.emailHtml ? C.emailHtml({}) : null, m = C.mail ? C.mail() : null, b = mailBox(html), cs = mailCards(b);
    var big = C.emailHtml({ size: 'large' }), bl = mailCards(mailBox(big));
    var cutH = C.emailHtml({ budget: 1500 }), cm = C.mail ? C.mail() : null;
    R.info.pm = { mailable: C.mailable ? C.mailable() : null, emailable: C.emailable(), tiles: tiles.length, cards: cs.length, last: cs.length ? ccTitle(cs[cs.length - 1]) : null,
                  m: m ? { shown: m.shown, total: m.total, copy: m.copy, tiles: m.tiles } : null, cut: cm ? { shown: cm.shown, total: cm.total, truncated: cm.truncated } : null,
                  cutTail: (cutH || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(-170) };
    R.chk.tilesMailable = typeof C.mailable === 'function' && C.mailable() === true && C.emailable() === false;
    R.chk.tilesBody = tiles.length > 2 && cs.length === tiles.length && cs.every(function (c, k) { return ccTitle(c) === titles[k]; }) && /Grand Total/.test(cs.length ? ccTitle(cs[cs.length - 1]) : '');
    R.chk.tilesAsEmail = !!m && m.copy === false && m.tiles === true && m.shown === tiles.length;
    R.chk.tilesSize = bl.length === tiles.length && /width="50%"/.test(big || '');
    R.chk.tilesEmailWords = !!cm && cm.truncated === true && /omitted to keep this email under the size limit\. Open the report for the full data, or attach it instead\./.test((cutH || '').replace(/\s+/g, ' ')) && !/left out to keep this copy/.test(cutH || '');
  };
  // (mailhid, 2026-11-05, the user's emailed pivot cards: a solid square where a diagonal's value was) a value its
  // highlight paints in its own fill (text colour = background colour) mails blank: its line kept (label, a blank value),
  // no span wearing the hidden pair; a value ruled in two colours keeps its span and colours. chid: the flat cards
  // (emailHtml's val), pmhid: a pivot's tiles (pivotMailHtml)
  var MH_HID = 'rgb(0, 128, 64)', MH_TX = 'rgb(198, 40, 40)', MH_BG = 'rgb(255, 235, 238)';
  function mhRows(c) { return c ? qa('table[style*="margin-top:6px"] tr', c) : []; }
  function mhPaint(el, color, bg) { el.style.setProperty('color', color); el.style.setProperty('background-color', bg); }
  function mhPair(b) { return qa('span', b).filter(function (s) { return !!s.style.color && s.style.color === s.style.backgroundColor; }).length; }
  S.chid = async function () {
    await until(function () { return on() && cards().length > 1; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, rows = pageRows(), d0 = td(rows[0], 'V_DATE'), d1 = td(rows[1], 'V_DATE');
    var want = [text(d0), text(d1)], n0 = mhRows(mailCards(mailBox(C.emailHtml({ size: 'standard' })))[0]).length;
    mhPaint(d0, MH_HID, MH_HID); mhPaint(d1, MH_TX, MH_BG);
    var b = mailBox(C.emailHtml({ size: 'standard' })), cs = mailCards(b), f0 = mhRows(cs[0]), f1 = mhRows(cs[1]);
    var v0 = f0[0] ? f0[0].cells[f0[0].cells.length - 1] : null, v1 = f1[0] ? f1[0].cells[f1[0].cells.length - 1] : null, s1 = v1 ? v1.querySelector('span') : null;
    R.info.mh = { want: want, n0: n0, n: [f0.length, f1.length], v0: v0 ? v0.innerHTML.slice(0, 160) : null, v1: v1 ? v1.innerHTML.slice(0, 160) : null, pair: mhPair(b) };
    R.chk.hidBlank = !!want[0] && !!v0 && v0.textContent === '\u00a0' && !v0.querySelector('span') && mhPair(b) === 0;
    R.chk.hidLine = n0 > 1 && f0.length === n0 && f1.length === n0 && f0[0].cells.length === 2 && !!text(f0[0].cells[0]);
    R.chk.hidKept = !!s1 && text(s1) === want[1] && s1.style.color === MH_TX && s1.style.backgroundColor === MH_BG;
  };
  S.pmhid = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, tr = qa('#pivotResultTable > tbody > tr').filter(function (r) { return r.style.display !== 'none'; })[0];
    var keyed = tr ? Array.prototype.filter.call(tr.cells, function (c) { return (c.hasAttribute('data-col-key') || c.hasAttribute('data-pv-ck')) && !c.classList.contains('pivot-grand-total') && !!c.textContent.trim(); }) : [];
    var hc = keyed[keyed.length - 1], kc = keyed[keyed.length - 2], want = [text(hc), text(kc)];
    var n0 = mhRows(mailCards(mailBox(C.emailHtml({})))[0]).length;
    if (hc) mhPaint(hc, MH_HID, MH_HID); if (kc) mhPaint(kc, MH_TX, MH_BG);
    var b = mailBox(C.emailHtml({})), f0 = mhRows(mailCards(b)[0]);
    var blank = f0.filter(function (r) { return r.cells[r.cells.length - 1].textContent === '\u00a0'; });
    var kept = f0.map(function (r) { return r.cells[r.cells.length - 1].querySelector('span'); }).filter(function (s) { return !!s && s.style.color === MH_TX && s.style.backgroundColor === MH_BG; });
    R.info.mh = { keyed: keyed.length, want: want, n0: n0, n: f0.length, blank: blank.length, kept: kept.length, pair: mhPair(b), b0: blank[0] ? blank[0].innerHTML.slice(0, 220) : null };
    R.chk.hidBlank = keyed.length > 2 && blank.length === 1 && !blank[0].cells[blank[0].cells.length - 1].querySelector('span') && mhPair(b) === 0;
    R.chk.hidLine = n0 > 2 && f0.length === n0 && f0.every(function (r) { return r.cells.length === 2 && !!text(r.cells[0]); });
    R.chk.hidKept = kept.length === 1 && text(kept[0]) === want[1];
  };
  // (tilegap, 2026-11-06, the user: "the boxes are not consistent sizes if the columns had no value so it looks different
  // from the browser") a column with no value keeps its line in the mailed tile, blank, as the tile on screen lists it:
  // a value emptied in the pivot table stays a line (its label, no value); every mailed tile as many lines as on screen
  S.pvgap = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, tr = qa('#pivotResultTable > tbody > tr').filter(function (r) { return r.style.display !== 'none'; })[0];
    var keyed = tr ? Array.prototype.filter.call(tr.cells, function (c) { return (c.hasAttribute('data-col-key') || c.hasAttribute('data-pv-ck')) && !c.classList.contains('pivot-grand-total') && !!c.textContent.trim(); }) : [];
    function blanks(rs) { return rs.filter(function (r) { return !text(r.cells[r.cells.length - 1]); }).length; }
    var f0 = mhRows(mailCards(mailBox(C.emailHtml({})))[0]), b0 = blanks(f0);
    var gc = keyed[keyed.length - 1], lab = gc ? gc.getAttribute('data-col-key') || gc.getAttribute('data-pv-ck') : null;
    if (gc) gc.innerHTML = '';
    var b = mailBox(C.emailHtml({})), cs = mailCards(b), f1 = mhRows(cs[0]), b1 = blanks(f1);
    var screen = cards().map(function (c) { return qa('.pnb-card-pvfields dd', c).length; });
    var mailed = cs.map(function (c) { return mhRows(c).length; });
    var bl = f1.filter(function (r) { return !text(r.cells[r.cells.length - 1]); });
    R.info.gap = { keyed: keyed.length, col: lab, n0: f0.length, n1: f1.length, b0: b0, b1: b1, screen: screen.slice(0, 8), mailed: mailed.slice(0, 8), tiles: [screen.length, cs.length] };
    R.chk.gapLine = keyed.length > 2 && f0.length > 2 && f1.length === f0.length && b1 === b0 + 1 && bl.every(function (r) { return r.cells.length === 2 && !!text(r.cells[0]); });
    R.chk.gapSame = screen.length > 2 && cs.length === screen.length && mailed.every(function (m, i) { return m === screen[i]; });
  };
  // (emailnine, 2026-12-06) a report's own <style> (its snippet's, as int-col-mat's) shapes its tiles on screen, and the mailed ones
  // follow it: the line it hides stays out, a value whose label it hides stands on the line before with the "(" and ")" the
  // style writes around it, the Grand Total it hides is not sent, the tiles of a row keep one height (blank lines for
  // the one whose second line it hides too), and no second host is left. The same style anywhere else on the page, or none:
  // every line and every tile, letter for letter as before.
  S.pmsty = async function () {
    await until(function () { return on() && cards().length > 2; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, tiles = cards(), n = tiles.length, plain = C.emailHtml({}), copy0 = C.copyHtml({});
    var F = '#pnbCardsHost .pnb-card-pvfields > ', css = '#pnbCardsHost .pnb-card.is-total { display: none; }\n'
      + F + 'dt:nth-of-type(1), ' + F + 'dd:nth-of-type(1) { display: none; }\n' + F + 'dt:nth-of-type(3) { display: none; }\n'
      + F + 'dd:nth-of-type(3)::before { content: "("; } ' + F + 'dd:nth-of-type(3)::after { content: ")"; }\n'
      + '#pnbCardsHost .pnb-card:nth-child(2) .pnb-card-pvfields > dd:nth-of-type(n+2), #pnbCardsHost .pnb-card:nth-child(2) .pnb-card-pvfields > dt:nth-of-type(n+2) { display: none; }';
    var st = document.createElement('style'); st.textContent = css;
    document.head.appendChild(st); await sleep(100);
    var head = C.emailHtml({});   // in the page's own head: not the report's
    var out = document.getElementById('reportSnippetOutput'), mine = !out;
    if (mine) { out = document.createElement('div'); out.id = 'reportSnippetOutput'; document.body.appendChild(out); }
    out.appendChild(st); await sleep(100);
    var t0 = tiles[0], lab = qa('.pnb-card-pvfields dt', t0).map(text), val = qa('.pnb-card-pvfields dd', t0).map(text);
    var shown = tiles.filter(function (c) { return getComputedStyle(c).display !== 'none'; });
    var html = C.emailHtml({}), m = C.mail(), b = mailBox(html), cs = mailCards(b), hosts = document.querySelectorAll('#pnbCardsHost').length;
    var rows = cs.map(function (c) { return mhRows(c).map(function (r) { return Array.prototype.map.call(r.cells, text); }); }), r0 = rows[0] || [], r1 = rows[1] || [];
    R.info.sty = { tiles: n, shown: shown.length, cards: cs.length, labels: lab, vals: val.slice(0, 5), r0: r0.slice(0, 4), r1: r1.slice(0, 5), hosts: hosts, total: m && m.total };
    R.chk.styTiles = n > 3 && shown.length === n - 1 && cs.length === n - 1 && m.total === n - 1 && cs.every(function (c, k) { return ccTitle(c) === text(q('.pnb-card-title', shown[k])); }) && !/Grand Total/.test(text(b));
    // a tile has three fields: the first is gone, the second has the third's value beside it
    R.chk.styLines = lab.length === 3 && r0.length === 1 && r0[0].length === 3 && r0[0][0] === lab[1] && r0[0][1] === val[1] && r0[0][2] === '(' + val[2] + ')';
    // the second tile shows none: one blank line, so it is as tall as the first
    R.chk.styHeight = cs.length > 1 && r1.length === r0.length && r1.length === 1 && r1[0].join('').replace(/\u00a0/g, '') === '';
    R.chk.styClean = hosts === 1 && cards().length === n && !document.querySelector('#pnbCardsHost[hidden]');
    var cp = C.copyHtml({}), cc = mailCards(mailBox(cp));
    R.chk.styCopy = cc.length === cs.length && JSON.stringify(cc.map(function (c) { return mhRows(c).length; })) === JSON.stringify(cs.map(function (c) { return mhRows(c).length; }));
    st.remove(); if (mine) out.remove(); await sleep(50);
    R.chk.styNone = head === plain && C.emailHtml({}) === plain && C.copyHtml({}) === copy0 && mailCards(mailBox(plain)).length === n;
  };
  // (emailnine) a value's data bar (shading's style=bar: a gradient on its cell) goes on the mailed card as the one on screen wears it:
  // across a field's whole value cell, the field table as wide as the card; behind the words of the title and the big
  // number; none on a value its highlight hides, and a picture is no bar. A card with none is laid out as before
  S.cbarm = async function () {
    await until(function () { return on() && cards().length > 1; }, 8000); await sleep(400);
    var C = window.Penumbra.cards, rows = pageRows(), G = 'linear-gradient(90deg, rgb(157, 195, 230) 40%, rgba(0, 0, 0, 0) 40%)';
    var mail = function () { return mailCards(mailBox(C.emailHtml({ size: 'standard' }))); }, plain = mail().map(function (c) { return c.outerHTML; });
    var bar = function (el) { return !!el && /gradient\(/.test(el.style.backgroundImage) && el.style.backgroundRepeat === 'no-repeat'; };
    var put = function (tr, col, v) { td(tr, col).style.setProperty('background-image', v); td(tr, col).style.setProperty('background-repeat', 'no-repeat'); };
    put(rows[0], 'V_DATE', G); put(rows[1], 'V_NAME', G); put(rows[1], 'V_AMOUNT', G);
    put(rows[2], 'V_DATE', G); mhPaint(td(rows[2], 'V_DATE'), MH_HID, MH_HID); put(rows[3], 'V_DATE', 'url("data:,x")');
    var cs = mail(), f0 = mhRows(cs[0]), c0 = f0[0] ? f0[0].cells[f0[0].cells.length - 1] : null, o0 = f0[1] ? f0[1].cells[f0[1].cells.length - 1] : null, t0 = f0[0] ? f0[0].closest('table') : null;
    var ti = cs[1] ? cs[1].firstElementChild.querySelector('span') : null, bg = cs[1] ? cs[1].querySelector('span[style*="font-size:19px"]') : null, f1 = mhRows(cs[1])[0], f2 = mhRows(cs[2])[0], f3 = mhRows(cs[3])[0];
    R.info.bar = { cards: cs.length, c0: c0 && c0.outerHTML.slice(0, 330), w: t0 && t0.getAttribute('width'), title: ti && ti.getAttribute('style'), big: bg && bg.getAttribute('style'), f2: f2 && f2.outerHTML.slice(0, 300) };
    R.chk.barField = bar(c0) && c0.getAttribute('width') === '100%' && t0.getAttribute('width') === '100%' && !bar(c0.querySelector('span')) && text(c0) === text(td(rows[0], 'V_DATE')) && !!o0 && !bar(o0) && !o0.hasAttribute('width');
    R.chk.barWords = bar(ti) && text(ti) === text(td(rows[1], 'V_NAME')) && bar(bg) && text(bg) === text(td(rows[1], 'V_AMOUNT')) && !!f1 && !f1.closest('table').hasAttribute('width');
    R.chk.barHidden = !!f2 && !/gradient/.test(cs[2].outerHTML) && f2.cells[f2.cells.length - 1].textContent === '\u00a0' && !f2.closest('table').hasAttribute('width');
    R.chk.barNone = plain.length > 5 && cs.slice(3).every(function (c, k) { return c.outerHTML === plain[k + 3]; });
    // the card on screen wears the same bar
    C.redraw(); await sleep(400);
    R.info.screen = qa('#pnbCardsHost .pnb-card').slice(0, 2).map(function (c) { return qa('[style*="gradient("]', c).length; });
    R.chk.barScreen = R.info.screen[0] === 1 && R.info.screen[1] === 2;
  };
  // (pvcopy) every tile the pivot shows, past Show more (1,003 rows, 1,000 drawn): 1,004 cards, the Grand Total last
  S.pcopymore = async function () {
    await until(function () { return on() && cards().length > 1000; }, 20000); await sleep(400);
    ccStub();
    var rows = qa('#pivotResultTable > tbody > tr').filter(function (tr) { return tr.style.display !== 'none'; }).length, drawnN = cards().length;
    var o = await ccCopy(), b = mailBox(o.html), cs = mailCards(b);
    R.info.pm = { rows: rows, drawn: drawnN, cards: cs.length, bytes: (o.html || '').length, last: cs.length ? ccTitle(cs[cs.length - 1]) : null };
    R.chk.allTiles = rows > 1000 && drawnN < rows + 1 && cs.length === rows + 1;
    R.chk.totalLast = cs.length > 0 && /Grand Total/.test(ccTitle(cs[cs.length - 1]) || '');
  };
  // (csweep3) a nested Board (H_GROUP, then H_GROUP2) copies its lanes as the board draws them: an open lane's every
  // row under it, whatever its inner groups' folds - it copied empty headings and said every group was collapsed
  S.gbcopy = async function () {
    await until(function () { return on() && document.body.classList.contains('pnb-board-on') && qa('#pnbCardsHost .pnb-cards-lane').length > 1; }, 10000); await sleep(500);
    ccStub();
    var lanes = qa('#groupedResultsContainer > .group-wrapper').filter(function (w) { return !w.classList.contains('group-grand-total') && w.style.display !== 'none' && !w.classList.contains('search-hidden'); });
    var lane0 = lanes[0], head0 = q('#pnbCardsHost .pnb-cards-lane .pnb-cards-lanehead');
    if (lane0 && !lane0.classList.contains('open') && head0) { head0.click(); await until(function () { return lane0.classList.contains('open'); }, 3000); await sleep(500); }
    lanes.forEach(function (w) { qa('.group-wrapper', w).forEach(function (g) { g.classList.remove('open'); var gc = q(':scope > .group-content', g); if (gc) gc.style.display = 'none'; }); });   // inner groups folded
    await sleep(800);
    var want = lanes.reduce(function (n, w) { return n + (w.classList.contains('open') ? qa('.group-wrapper.group-leaf', w).reduce(function (m, l) { return m + qa(':scope > .group-content > table > tbody > tr', l).filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length; }, 0) : 0); }, 0);
    var drawnN = qa('#pnbCardsHost .pnb-cards-lane .pnb-card').length;
    var o = await ccCopy(), b = mailBox(o.html), heads = qa('div[style*="border-radius:6px"]', b), cs = mailCards(b);
    R.info.gb = { lanes: lanes.length, open: lanes.map(function (w) { return w.classList.contains('open'); }), want: want, drawn: drawnN, heads: heads.length, cards: cs.length, h0: heads[0] ? heads[0].textContent.slice(0, 60) : null };
    R.chk.laneCards = want > 0 && cs.length === want;
    R.chk.laneHeads = heads.length === lanes.length && !!lane0 && heads[0].textContent.indexOf(text(q(':scope > .group-header .group-name', lane0))) >= 0;
    R.chk.laneToast = ccSaid(new RegExp('SUCCESS: Copied ' + want + ' cards? to the clipboard\\.')) && !ccSaid(/every group is collapsed/);
  };
  // (csweep3, the second look) the keyboard's Show more over tiles: the focus lands on the first tile it drew, a row's -
  // never the Grand Total (the last tile drawn before) nor the row after the first new one
  S.pw5more = async function () {
    await until(function () { return on() && C().state() && C().state().pivot === true && cards().length >= 1000 && !!q('#pnbCardsHost .pnb-cards-morebtn'); }, 30000); await sleep(400);
    var n0 = cards().length, mb = q('#pnbCardsHost .pnb-cards-morebtn');
    mb.focus(); mb.click(); await until(function () { return cards().length > n0; }, 5000); await sleep(300);
    var ae = document.activeElement, cs = cards(), ai = cs.indexOf(ae);
    R.info.more = { n0: n0, n1: cs.length, ai: ai, total: !!(ae && ae.classList && ae.classList.contains('is-total')) };
    R.chk.moreFocusRow = n0 === 1001 && ai === n0 - 1 && !ae.classList.contains('is-total') && cs[cs.length - 1].classList.contains('is-total');
  };
  // (csweep3) the List layout: the picked group's cards alone - the groups it does not show (.pnb-gl-off) are left out
  S.ggcopy = async function () {
    await until(function () { return on() && document.body.classList.contains('pnb-gl-on') && !!q('#groupedResultsContainer .group-wrapper.pnb-gl-sel') && !!q('#groupedResultsContainer .group-wrapper.pnb-gl-off'); }, 10000); await sleep(600);
    ccStub();
    // the other groups open too (opened in Stacked, kept open while the List hides them): the copy must still leave them out
    qa('#groupedResultsContainer .group-wrapper.group-leaf.pnb-gl-off').forEach(function (w) { w.classList.add('open'); });
    await sleep(300);
    var shown = qa('#groupedResultsContainer .group-wrapper.group-leaf').filter(function (w) { return !w.classList.contains('pnb-gl-off') && !w.closest('.pnb-gl-off'); });
    var want = shown.reduce(function (n, w) { return n + (w.classList.contains('open') ? qa(':scope > .group-content > table > tbody > tr', w).filter(function (tr) { return !tr.classList.contains('search-hidden'); }).length : 0); }, 0);
    var o = await ccCopy(), b = mailBox(o.html), heads = qa('div[style*="border-radius:6px"]', b), cs = mailCards(b);
    R.info.gl = { shown: shown.length, want: want, heads: heads.length, cards: cs.length };
    R.chk.listOnly = shown.length >= 1 && want > 0 && heads.length === shown.length && cs.length === want;
  };
  // ---- (cardlink, 2026-11-05) a card's link by its RECORD; Copy link to this card; Alt+Shift+L ----
  function clipStub() { window.__clip = null; window._pnbClipboard = function () { return { writeText: function (t) { window.__clip = String(t); return Promise.resolve(); } }; }; }
  function toastsText() { return qa('.pnb-toast-msg').map(text).join(' | '); }
  function tokOf(url) { var m = /[?&]view=([^&]+)/.exec(url || ''); return m ? m[1] : null; }
  function VLk() { return window.PenumbraViewLink; }
  function clipView() { var t = tokOf(window.__clip); return t ? VLk().decode(t) : null; }
  function vidOf(tr) { var m = tr ? window.Penumbra.findHost.rows()[rowIdx(tr)] : null; return m ? String(m.get('V_ID')) : null; }
  function detVid() { var d = C().details(); return (d && d.tr) ? vidOf(d.tr) : null; }
  function trOfCard(card) { var i = parseInt(card.getAttribute('data-row'), 10), rs = qa('#resultsTable > tbody > tr'); for (var k = 0; k < rs.length; k++) if (rowIdx(rs[k]) === i) return rs[k]; return null; }
  function altL(el, ctrl) { var ev = new KeyboardEvent('keydown', { key: 'L', code: 'KeyL', altKey: !ctrl, ctrlKey: !!ctrl, shiftKey: true, bubbles: true, cancelable: true }); (el || document.body).dispatchEvent(ev); return ev; }
  function escMenu() { var m = menu(); if (m) keyOn(m, 'Escape'); }
  S.cklA = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    clipStub();
    var VL = VLk(), c35 = cards()[35], tr = trOfCard(c35), want = vidOf(tr); R.info.want = want;
    C().openDetails(c35); await sleep(200);
    var b = VL.build(), d = VL.decode(b.token); R.info.d = d;
    R.chk.carriesRecord = !!d && !!d.ck && d.cd === undefined && same(d.ck.k, ['V_ID']) && typeof d.ck.h === 'string';
    R.chk.sameAsRow = !!d && !!d.ck && same(d.ck, VL.record(tr));
    R.chk.noValues = !!d && !!d.ck && same(Object.keys(d.ck).sort(), ['h', 'k']);   // the names and a signature: never the values
    R.chk.included = (b.included || []).indexOf('open card') >= 0;
    R.chk.described = (VL.describe(b) || []).indexOf('the open card (found again by V_ID)') >= 0;
    var btn = q('#pnbCardDetails .pnb-cdet-link');
    R.chk.iconShown = !!btn && vis(btn) && /Alt\+Shift\+L/.test(btn.title) && btn.getAttribute('aria-label') === 'Copy link to this card';
    if (btn) btn.click();
    await sleep(300);
    var d1 = clipView();
    R.chk.iconCopies = !!d1 && !!d1.ck && same(d1.ck, d.ck) && d1.cv === 1 && detOpen();
    R.info.toast = toastsText();
    R.chk.toastWords = qa('.pnb-toast-msg').some(function (m) { return text(m) === 'Link to this card copied.'; });   // (cardlink 2, the user: short)
    rclick(q('#pnbCardDetails .pnb-cdet-fields dd[data-col="V_DATE"]')); await sleep(150);
    var ma = acts(), li = menu() ? q('.pnb-hm-item[data-act="cardLink"]', menu()) : null; R.info.detActs = ma;
    R.chk.menuInWindow = !!li && text(q('.pnb-hm-label', li)) === 'Copy link to this card' && text(q('.pnb-hm-note', li)) === 'Alt+Shift+L' && ma.indexOf('cardLink') === ma.indexOf('cardPrint') + 1;
    window.__clip = null;
    if (li) li.click(); else escMenu();
    await sleep(300);
    var d2 = clipView();
    R.chk.menuCopies = !!d2 && !!d2.ck && same(d2.ck, d.ck);
    // Alt+Shift+L: the open card's link (copyCard), else the view's; in a field too; Ctrl+Shift+L still Configure cards
    var cc0 = VL.copyCard, ncc = 0;
    if (cc0) VL.copyCard = function () { ncc++; return cc0.apply(VL, arguments); };
    window.__clip = null;
    var k1 = altL(q('#pnbCardDetails .pnb-cdet-box')); await sleep(300);
    var d3 = clipView();
    R.chk.hotkeyCard = k1.defaultPrevented && ncc === 1 && !!d3 && !!d3.ck && same(d3.ck, d.ck);
    C().closeDetails(); await sleep(200);
    window.__clip = null;
    var k2 = altL(document.body); await sleep(300);
    var d4 = clipView();
    R.chk.hotkeyView = k2.defaultPrevented && ncc === 1 && !!d4 && !d4.ck && d4.cv === 1;
    var box = q('#tableSearch'); box.focus(); window.__clip = null;
    var k3 = altL(box); await sleep(300);
    R.chk.hotkeyInField = k3.defaultPrevented && !!clipView() && box.value === '';
    box.blur();
    if (cc0) VL.copyCard = cc0;
    altL(document.body, true); await sleep(250);
    R.chk.hotkeyNoClash = C().configOpen() === true;
    C().closeConfig(); await sleep(150);
    // a card's own menu (its white space): Copy link to this card, for THAT card, no window opened
    var c40 = cards()[40], tr40 = trOfCard(c40);
    rclickWhite(c40); await sleep(150);
    var ca = acts(), cl = menu() ? q('.pnb-hm-item[data-act="cardLink"]', menu()) : null; R.info.cardActs = ca;
    R.chk.cardMenu = !!cl && ca.indexOf('cardLink') === ca.indexOf('cardOpen') + 1 && !q('.pnb-hm-note', cl);
    window.__clip = null;
    if (cl) cl.click(); else escMenu();
    await sleep(300);
    var d5 = clipView();
    R.chk.cardMenuCopies = !!d5 && !!d5.ck && same(d5.ck, VL.record(tr40)) && !same(d5.ck, d.ck) && !detOpen();
    var pm = window.PenumbraPageMenu ? window.PenumbraPageMenu.items() : [], vi = pm.filter(function (x) { return x && x.act === 'viewLink'; })[0];
    R.chk.pageMenuNote = !!vi && vi.note === 'Alt+Shift+L';
    // (cardlink 2) the window scrolled half way: the link carries it as a share (ds)
    C().openDetails(c35); await sleep(250);
    var sc = q('#pnbCardDetails .pnb-cdet-body'); sc.scrollTop = Math.round((sc.scrollHeight - sc.clientHeight) / 2); await sleep(100);
    var d6 = VL.decode(VL.build().token); R.info.ds = { ds: d6 && d6.ds, sh: sc.scrollHeight, ch: sc.clientHeight };
    R.chk.carriesScroll = !!d6 && d6.ds >= 0.35 && d6.ds <= 0.65 && same(d6.ck, d.ck);
    C().closeDetails(); await sleep(150);
    // the links cklB / C / D open: sorted the other way (the record on page 2, at another place); a record no row has; one the filter hides
    var dt = JSON.parse(JSON.stringify(d6 || d)); dt.o = 'V_ID|desc'; delete dt.tr; R.info.token = tok(dt);
    var dg = JSON.parse(JSON.stringify(d)); dg.ck.h = '1.2.3'; R.info.tokenGone = tok(dg);
    var df = JSON.parse(JSON.stringify(d)); df.s = 'zzqqzzqq'; R.info.tokenFiltered = tok(df);
  };
  S.cklB = async function () {
    await until(function () { return on() && cards().length > 0 && detOpen(); }, 10000); await sleep(300);
    var want = P.get('want'), dd = C().details();
    R.info.b = { want: want, got: detVid(), at: dd.at, page: text(q('#pageInfo')), pos: detPos() };
    R.chk.bootsCards = on() && VLk().active();
    R.chk.detailsOpen = detOpen();
    R.chk.sameRecord = detOpen() && !!want && detVid() === want;
    R.chk.otherPlace = detOpen() && dd.at !== 35;
    R.chk.pageTurned = /Page 2/.test(text(q('#pageInfo')) || '') && detOpen() && vis(cards()[dd.at]);
    var sent = VLk().decode(P.get('view')), sb = q('#pnbCardDetails .pnb-cdet-body'), got = sb ? sb.scrollTop / Math.max(1, sb.scrollHeight - sb.clientHeight) : 0;
    R.info.scroll = { sent: sent && sent.ds, got: got };
    R.chk.scrolledAsSent = !!sent && sent.ds > 0 && Math.abs(got - sent.ds) < 0.1;
  };
  S.cklC = async function () {
    await until(function () { return on() && cards().length > 0; }, 10000); await sleep(1800);
    R.info.toast = toastsText();
    R.chk.noWindow = !detOpen();
    R.chk.saysGone = /That card is no longer in this report\./.test(toastsText());
  };
  S.cklD = async function () {
    await until(function () { return !!q('.pnb-vl-recshow'); }, 10000);
    R.info.toast = toastsText();
    R.chk.noWindow = !detOpen();
    R.chk.saysFiltered = /That card is hidden by the filter\./.test(toastsText());
    var b = q('.pnb-vl-recshow'); R.chk.offersClear = !!b && vis(b) && text(b) === 'Show it';
    if (b) b.click();
    await until(function () { return detOpen(); }, 8000); await sleep(250);
    R.info.d = { got: detVid(), want: P.get('want'), box: q('#tableSearch').value };
    R.chk.clearOpens = detOpen() && detVid() === P.get('want') && !String(q('#tableSearch').value || '').trim();
  };
  S.cklT = async function () {
    await until(function () { return !!sw() && !on() && shownRows().length > 0; }, 8000);
    clipStub();
    var r7 = shownRows()[7], ok = C().openRow(r7); R.info.want = vidOf(r7);
    await sleep(200);
    var b = VLk().build(), d = VLk().decode(b.token);
    R.chk.tableWindow = !!ok && detOpen() && C().details().tr === r7 && !on();
    R.chk.carriesRecord = !!d && !!d.ck && d.cv === undefined && same(d.ck, VLk().record(r7));
    var btn = q('#pnbCardDetails .pnb-cdet-link'); R.chk.iconShown = !!btn && vis(btn);
    var dt = JSON.parse(JSON.stringify(d || {})); dt.o = 'V_ID|desc'; delete dt.tr; R.info.token = tok(dt);
  };
  S.cklTB = async function () {
    await until(function () { return detOpen(); }, 10000); await sleep(300);
    var dd = C().details(); R.info.b = { got: detVid(), want: P.get('want'), page: text(q('#pageInfo')) };
    R.chk.tableStays = !on() && vis(q('#resultsTable'));
    R.chk.sameRecord = detOpen() && detVid() === P.get('want') && !!dd.tr && dd.tr.style.display !== 'none';
  };
  S.gklA = async function () {
    await until(function () { return on() && cards().length > 12; }, 10000); await sleep(300);
    clipStub();
    C().openDetails(cards()[12]); await sleep(200);
    var tr = C().details().tr; R.info.want = vidOf(tr);
    var b = VLk().build(), d = VLk().decode(b.token); R.info.d = d;
    R.chk.carriesRecord = !!d && d.m === 'group' && !!d.ck && same(d.ck, VLk().record(tr));
    R.info.token = tok(JSON.parse(JSON.stringify(d || {})));
  };
  S.gklB = async function () {
    await until(function () { return detOpen(); }, 12000); await sleep(300);
    R.info.b = { got: detVid(), want: P.get('want') };
    R.chk.groupedOpens = on() && !!q('#groupedResultsContainer .pnb-card, #pnbCardsHost .pnb-card') && detOpen() && detVid() === P.get('want');
  };
  // the grouped table's own window (This row as a card over the bands): the record found among the bands' rows
  S.gklT = async function () {
    await until(function () { return !on() && qa('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr').length > 6; }, 10000); await sleep(300);
    var tr = qa('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr')[5], ok = C().openRow(tr); R.info.want = vidOf(tr);
    await sleep(200);
    var b = VLk().build(), d = VLk().decode(b.token);
    R.chk.carriesRecord = !!ok && detOpen() && !!d && d.m === 'group' && !d.cv && !!d.ck && same(d.ck, VLk().record(tr));
    R.info.token = tok(JSON.parse(JSON.stringify(d || {})));
  };
  S.gklTB = async function () {
    await until(function () { return detOpen(); }, 12000); await sleep(300);
    var dd = C().details(); R.info.b = { got: detVid(), want: P.get('want') };
    R.chk.groupedRow = !on() && detOpen() && detVid() === P.get('want') && !!dd.tr && !!dd.tr.closest('#groupedResultsContainer');
  };
  // (cardlink 2, the user: "didnt work in a pivot") a pivot tile's own link: its icon, its menu item, its key; the page it opens
  S.pklP = async function () {
    await until(function () { return on() && cards().length > 3; }, 10000); await sleep(300);
    clipStub();
    C().openDetails(cards()[3]); await sleep(200);
    R.info.want = detTitle();
    var btn = q('#pnbCardDetails .pnb-cdet-link');
    R.chk.iconShown = detOpen() && !!btn && vis(btn);
    var val = q('#pnbCardDetails [data-pvc]');
    if (val) rclick(val);
    await sleep(150);
    R.info.acts = acts();
    R.chk.menuItem = !!menu() && acts().indexOf('cardLink') >= 0;
    escMenu(); await sleep(100);
    var b = VLk().build(), d0 = VLk().decode(b.token); R.info.d = d0;
    R.chk.carriesTile = !!d0 && d0.m === 'pivot' && !!d0.ck && d0.ck.p === 1 && typeof d0.ck.h === 'string' && d0.ck.k === undefined;
    window.__clip = null;
    var k = altL(q('#pnbCardDetails .pnb-cdet-box')); await sleep(300);
    var d = clipView();
    R.chk.hotkeyCard = k.defaultPrevented && !!d && !!d.ck && !!d0 && same(d.ck, d0.ck) && qa('.pnb-toast-msg').some(function (m) { return text(m) === 'Link to this card copied.'; });
    R.info.token = tok(JSON.parse(JSON.stringify(d0 || {})));
  };
  S.pklB = async function () {
    await until(function () { return on() && detOpen(); }, 12000); await sleep(300);
    R.info.b = { got: detTitle(), want: P.get('want') };
    R.chk.tileOpens = detOpen() && !!P.get('want') && detTitle() === P.get('want');
  };
  // (cardlink 2, the user: "didnt work in a group") a link from grouped cards with a band folded: the record opens AFTER the link's
  // open groups are set (they redrew the cards and closed its window); a record in the folded band: its band opened
  S.gklC = async function () {
    await until(function () { return on() && grps().length > 2 && cards().length > 20; }, 10000); await sleep(300);
    var ws = wrappers();
    tog(0).click(); await until(function () { return shut(grps()[0]); }, 4000); await sleep(200);
    var c = cards()[3]; C().openDetails(c); await sleep(200);
    var tr = C().details().tr; R.info.want = vidOf(tr);
    var b = VLk().build(), d = VLk().decode(b.token); R.info.d = d && { go: d.go, ga: d.ga, ck: d.ck };
    R.chk.carriesGroups = !!d && d.m === 'group' && (!!d.go || !!d.gb || !!d.gt);
    R.info.token = tok(JSON.parse(JSON.stringify(d || {})));
    var tr0 = q('.group-content > table > tbody > tr', ws[0]); R.info.want2 = vidOf(tr0);
    var df = JSON.parse(JSON.stringify(d || {})); df.ck = VLk().record(tr0); delete df.ds; R.info.tokenFolded = tok(df);
  };
  S.gklD = async function () {
    await until(function () { return on() && detOpen(); }, 12000); await sleep(800);
    R.info.b = { got: detVid(), want: P.get('want'), w0: wrappers()[0] && wrappers()[0].className };
    R.chk.opensWithFolds = detOpen() && detVid() === P.get('want');
    R.chk.foldKept = !!wrappers()[0] && !wrappers()[0].classList.contains('open');
  };
  S.gklE = async function () {
    await until(function () { return on() && detOpen(); }, 12000); await sleep(800);
    R.info.b = { got: detVid(), want: P.get('want'), w0: wrappers()[0] && wrappers()[0].className };
    R.chk.opensFolded = detOpen() && detVid() === P.get('want');
    R.chk.groupOpened = !!wrappers()[0] && wrappers()[0].classList.contains('open');
  };
  // ---- (viewstrict, 2026-11-05) a strict link visit; Keep this as my view; Leave the shared view ----
  function calcNames() { var A = window.PenumbraCalc && window.PenumbraCalc.active ? window.PenumbraCalc.active() : []; return A.map(function (d) { return d.name; }); }
  function lsMap(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function shownCols2() { return qa('#tableHeader th[data-colname]').filter(function (t) { return t.style.display !== 'none'; }).map(function (t) { return t.getAttribute('data-colname'); }); }
  function ctrlShiftH() { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); }
  S.vstA = async function () {
    await until(function () { return shownRows().length > 0; }, 8000); await sleep(300);
    var b = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(b.token);
    R.chk.carriesRowHeight = !!d && (d.rh === 0 || d.rh === 1);
    var dl = JSON.parse(JSON.stringify(d || {}));
    if (dl.c && Array.isArray(dl.c.v)) dl.c.v = dl.c.v.filter(function (n) { return n !== 'V_LINK'; });
    dl.th = 'theme-dark-blue'; dl.dn = 'compact'; dl.rh = 0; dl.cc = [{ name: 'LINKCALC', formula: '{H_NUM} + 1' }];
    R.info.token = tok(dl); R.info.want = 'x';
  };
  S.vstB = async function () {
    await until(function () { return shownRows().length > 0 && window.PenumbraViewLink.active(); }, 10000); await sleep(1200);
    var keepB = q('.pnb-vl-keep'), leaveB = q('.pnb-vl-leave');
    R.info.toast = qa('.pnb-toast-msg').map(text);
    R.chk.noteButtons = qa('.pnb-toast-msg').some(function (m) { return text(m) === 'Opened a shared view.'; }) && !!keepB && !!leaveB && text(keepB) === 'Keep as my view' && text(leaveB) === 'Leave';
    R.chk.linkLayout = shownCols2().indexOf('V_LINK') < 0 && shownCols2().indexOf('V_NAME') >= 0;
    R.info.calc = calcNames();
    R.chk.calcStrict = calcNames().indexOf('LINKCALC') >= 0 && calcNames().indexOf('MYCALC') < 0;
    R.chk.rowFromLink = document.body.classList.contains('disable-auto-expand');   // the link's rh 0; the reader's own true
    R.chk.ownDensity = !document.body.classList.contains('density-compact');   // the reader chose Standard for this report
    var cb = q('#spClearStorage'), kb = q('#spKeepView');
    R.chk.clearIsLeave = !!cb && text(cb) === 'Leave the shared view' && !!kb && text(kb) === 'Keep this as my view';
    R.chk.oneLine = !!cb && !!kb && kb.parentNode === cb.parentNode && getComputedStyle(kb.parentNode).display === 'flex' && kb.nextElementSibling === cb && getComputedStyle(cb).flexGrow === '1' && getComputedStyle(kb).flexGrow === '1';   // (viewstrict 2)
    rclick(fth('V_NAME')); await sleep(150);
    var a = acts(), last = menu() ? qa('.pnb-hm-item', menu()).slice(-1)[0] : null; R.info.acts = a;
    R.chk.menuKeepLeave = a.indexOf('viewKeep') >= 0 && a[a.length - 1] === 'clearPrefs' && !!last && text(q('.pnb-hm-label', last)) === 'Leave the shared view' && a.indexOf('viewKeep') === a.length - 2;
    if (menu()) keyOn(menu(), 'Escape');
    await sleep(100);
    var pm = window.PenumbraPageMenu ? window.PenumbraPageMenu.items().map(function (x) { return x && x.act; }) : [];
    R.chk.pageMenu = pm.indexOf('viewKeep') >= 0 && pm.indexOf('viewLeave') >= 0;
    ctrlShiftH(); await sleep(80); ctrlShiftH(); await sleep(150);   // twice: false again, which would differ from the reader's true if written
    R.chk.visitNoWrite = lsMap('penumbra_pref_rowExpand').lrfix === true && lsMap('penumbra_calc_columns').lrfix && lsMap('penumbra_calc_columns').lrfix[0].name === 'MYCALC';
    // Keep this as my view
    window.__nav = null; window.__pnbVlNav = function (u) { window.__nav = u; };   // (vlsweep #8, 2026-11-22) Keep ends the visit with a reload: the suite's seam first, or the page left for ?id= alone (no scn)
    if (keepB && keepB.isConnected) keepB.click(); else window.PenumbraViewLink.keep();
    await sleep(400);
    var cp = lsMap('penumbra_column_prefs').lrfix, calc = lsMap('penumbra_calc_columns').lrfix;
    R.info.kept = { cp: cp && { visible: cp.visible }, calc: calc, rx: lsMap('penumbra_pref_rowExpand').lrfix, dn: lsMap('penumbra_pref_density').lrfix };
    R.chk.keptLayout = !!cp && Array.isArray(cp.visible) && cp.visible.indexOf('V_LINK') < 0 && same(cp.visible, shownCols2());
    R.chk.keptCalc = Array.isArray(calc) && same(calc.map(function (d) { return d.name; }), ['LINKCALC']);
    R.chk.keptRow = lsMap('penumbra_pref_rowExpand').lrfix === false;
    R.chk.keptOwnDensity = lsMap('penumbra_pref_density').lrfix === 'standard';
    R.chk.keptToast = qa('.pnb-toast-msg').some(function (m) { return /^Saved as your view\./.test(text(m)); });
    // Leave the shared view (the note's button), and Clear all customizations during the visit
    window.__nav = null; window.__pnbVlNav = function (u) { window.__nav = u; };
    var lb = q('.pnb-vl-leave'); if (lb) lb.click(); else window.PenumbraViewLink.leave();
    await sleep(100);
    R.chk.leaveUrl = window.__nav === location.pathname + '?id=lrfix';
    window.__nav = null;
    if (cb) cb.click();
    await sleep(100);
    R.chk.clearAllLeaves = window.__nav === location.pathname + '?id=lrfix';
  };
  S.vstC = async function () {
    await until(function () { return shownRows().length > 0 && window.PenumbraViewLink.active(); }, 10000); await sleep(800);
    R.chk.linkDensity = document.body.classList.contains('density-compact');   // no density of the reader's own: the link's
    window.__nav = null; window.__pnbVlNav = function (u) { window.__nav = u; };   // (vlsweep #8, 2026-11-22) Keep ends the visit with a reload: the suite's seam first, or the page left for ?id= alone (no scn)
    window.PenumbraViewLink.keep(); await sleep(300);
    R.chk.keptDensity = lsMap('penumbra_pref_density').lrfix === 'compact';
  };
  // ---- (hscroll, 2026-11-06) the folded header; a Stacked box's column at its left edge; the Board's lane ----
  S.hsA = async function () {
    await until(function () { return shownRows().length > 0; }, 8000); await sleep(300);
    var hc = q('#reportHeaderContainer'); R.info.hasHdr = !!hc;
    var b0 = window.PenumbraViewLink.build();
    R.chk.noHdrWhenShown = !!b0.url && b0.url.indexOf('&noheader') < 0;
    if (hc) hc.classList.add('is-collapsed');
    var b1 = window.PenumbraViewLink.build(); R.info.url = b1.url && b1.url.slice(0, 160);
    R.chk.hdrUrl = !!hc && !!b1.url && /&noheader&view=/.test(b1.url);
    R.chk.hdrSaid = (b1.included || []).indexOf('header hidden') >= 0 && (window.PenumbraViewLink.describe(b1) || []).indexOf('header hidden') >= 0;
    if (hc) hc.classList.remove('is-collapsed');
  };
  function openBox() { return qa('#groupedResultsContainer .group-wrapper.open > .group-content').filter(function (b) { return b.getClientRects().length && b.querySelector('thead th[data-colname]'); })[0] || null; }
  function boxLeftCol(box) {
    var edge = box.getBoundingClientRect().left, ths = qa('thead th[data-colname]', box);
    for (var i = 0; i < ths.length; i++) { var t = ths[i]; if (!t.getClientRects().length || t.getAttribute('data-colname') === '#') continue; if (t.getBoundingClientRect().right > edge + 2) return t.getAttribute('data-colname'); }
    return null;
  }
  S.ghsA = async function () {
    await until(function () { return qa('#groupedResultsContainer .group-wrapper').length > 0; }, 10000); await sleep(400);
    var w = q('#groupedResultsContainer .group-wrapper'), hd = w ? q(':scope > .group-header', w) : null;
    if (w && !w.classList.contains('open') && hd) { hd.click(); await sleep(600); }
    var box = openBox(); R.info.box = !!box && [box.scrollWidth, box.clientWidth];
    if (box) { box.scrollLeft = Math.round((box.scrollWidth - box.clientWidth) * 0.6); await sleep(150); }
    var want = box ? boxLeftCol(box) : null;
    var d = window.PenumbraViewLink.decode(window.PenumbraViewLink.build().token); R.info.gb = d && d.gb; R.info.want = want;
    R.chk.carriesCol = !!d && Array.isArray(d.gb) && d.gb.some(function (x) { return x[2] && x[2] === want; }) && !!want;
    R.info.token = tok(JSON.parse(JSON.stringify(d || {})));
  };
  S.ghsB = async function () {
    await until(function () { return !!openBox(); }, 12000); await sleep(1200);
    var box = openBox(), want = P.get('want'), got = box ? boxLeftCol(box) : null; R.info.b = { want: want, got: got, sl: box && box.scrollLeft };
    R.chk.boxAtCol = !!box && box.scrollLeft > 0 && !!want && got === want;
  };
  function board() { return q('#pnbCardsHost > .pnb-cards-board'); }
  function boardLeftLane(b) { var left = b.getBoundingClientRect().left, ls = qa(':scope > .pnb-cards-lane', b); for (var i = 0; i < ls.length; i++) if (ls[i].getBoundingClientRect().right > left + 2) return ls[i].getAttribute('data-lane-key'); return null; }
  S.gbdA = async function () {
    await until(function () { return !!board() && qa('.pnb-cards-lane', board()).length > 2; }, 12000); await sleep(600);
    var b = board(); b.scrollLeft = b.scrollWidth; await sleep(200);   // past the first lane
    var want = boardLeftLane(b), bb = window.PenumbraViewLink.build(), d = window.PenumbraViewLink.decode(bb.token);
    R.info.lane = { want: want, bl: d && d.bl, sw: b.scrollWidth, cw: b.clientWidth };
    R.chk.carriesLane = !!d && !!want && d.bl === want;
    R.chk.laneSaid = (window.PenumbraViewLink.describe(bb) || []).some(function (x) { return / lane$/.test(x); });
    R.info.token = tok(JSON.parse(JSON.stringify(d || {}))); R.info.want = want;
  };
  S.gbdB = async function () {
    await until(function () { return !!board() && qa('.pnb-cards-lane', board()).length > 2; }, 12000); await sleep(1500);
    var b = board(), got = b ? boardLeftLane(b) : null; R.info.b = { want: P.get('want'), got: got, sl: b && b.scrollLeft };
    R.chk.laneAtLeft = !!b && b.scrollLeft > 0 && got === P.get('want');
  };
  // (wcagser, 2026-11-06, WCAG 4.1.2) Stacked bands in the cards: the head is no button (no role, no tabindex, no
  // aria-expanded): main.js's name and Hide this group X are, siblings - one name + one X tab stop per band, no button in a
  // button; Enter on the name folds the band (its aria-expanded follows) and again opens it; Shift+F10 on the name opens
  // the band's menu, Escape back to the name
  S.gwcag = async function () {
    await until(function () { return on() && grps().length > 2 && cards().length > 0 && document.body.classList.contains('pnb-cards-inband'); }, 10000); await sleep(200);
    var gs = grps(), hds = gs.map(function (g) { return q(':scope > .group-header', g); });
    R.info.head = hds.slice(0, 3).map(function (h) { return h && [h.className, h.getAttribute('role'), h.getAttribute('tabindex'), h.getAttribute('aria-expanded')]; });
    R.chk.headNoRole = hds.length > 2 && hds.every(function (h) { return !!h && h.classList.contains('pnb-cards-bandhead') && !h.hasAttribute('role') && !h.hasAttribute('tabindex') && !h.hasAttribute('aria-expanded'); });
    // the tab stops in each band's head: exactly its name and its X, in that order
    var stops = hds.map(function (h) { return [h].concat(qa('*', h)).filter(function (n) { return n.tabIndex >= 0 && !n.disabled && n.getClientRects().length > 0; }); });
    R.info.stops = stops.slice(0, 3).map(function (st) { return st.map(function (n) { return n.className || n.tagName; }); });
    R.chk.tabStops = stops.length > 2 && stops.every(function (st, i) { return st.length === 2 && st.indexOf(q('.group-name', hds[i])) >= 0 && st.indexOf(q('.group-hide', hds[i])) >= 0; });
    R.chk.hideButton = hds.every(function (h) {
      var x = q('.group-hide', h), nm = q('.group-name', h);
      return !!x && x.getAttribute('role') === 'button' && x.getAttribute('aria-label') === 'Hide this group' && !(x.parentNode.closest && x.parentNode.closest('[role="button"], button'))
        && !!nm && nm.getAttribute('role') === 'button' && !nm.contains(x) && !(nm.parentNode.closest && nm.parentNode.closest('[role="button"], button'));
    });
    // Enter on the name: the band folds, the name's aria-expanded follows, the focus stays; Enter again: open
    var w1 = gs[1], n1 = tog(1), drawn0 = cards().length;
    n1.focus(); keyC(n1, 'Enter', 13);
    await until(function () { return !w1.classList.contains('open') && n1.getAttribute('aria-expanded') === 'false'; }, 4000); await sleep(200);
    var folded = !w1.classList.contains('open') && n1.getAttribute('aria-expanded') === 'false' && document.activeElement === n1 && !q('.pnb-card', w1) && cards().length < drawn0;
    keyC(n1, 'Enter', 13);
    await until(function () { return w1.classList.contains('open') && n1.getAttribute('aria-expanded') === 'true' && !!q('.pnb-card', w1); }, 4000); await sleep(200);
    R.info.enter = [folded, w1.className, n1.getAttribute('aria-expanded'), cards().length, drawn0];
    R.chk.nameEnter = folded && w1.classList.contains('open') && n1.getAttribute('aria-expanded') === 'true' && !!q('.pnb-card', w1) && !hds[1].hasAttribute('aria-expanded');
    // Shift+F10 on the name: the band's own menu (the group's items, the cards' with it), focus in it; Escape: the name
    var n0 = tog(0); n0.focus(); keyOn(n0, 'F10', true); await sleep(100);
    var m = menu(), a = m ? acts() : []; R.info.menu = a;
    var opened = !!m && m.contains(document.activeElement) && text(q('.pnb-hm-name', m)) === gname(gs[0]) && a.indexOf('gToggle') >= 0 && a.indexOf('cardSize') >= 0;
    if (m) { keyOn(document.activeElement, 'Escape'); await sleep(100); }
    R.chk.nameMenu = opened && !menu() && document.activeElement === n0;
  };
  // (wcag mod 2026-11-07) M1: a card's Shift+F10 menu lists its Fields, each field's own menu (Filter to, Exclude, Sort,
  // Hide this field, Show only) as a right-click on its value opens it; the mouse's menu unchanged. M5: Show as table from
  // the keyboard's menu puts the focus on the row's cell; Hide this field keeps it on the row's card. M3 / M4: the note
  // icons at full opacity at rest, the tiles' total title and three hovers on --brand-text.
  function wmItem(sub, name) { return sub ? qa('.pnb-hm-item', sub).filter(function (i) { return text(q('.pnb-hm-label', i)) === thName(name); })[0] || null : null; }
  async function wmFieldMenu(card, name) {
    card.focus(); keyOn(card, 'F10', true); await sleep(100);
    var sub = menu() && q('.pnb-hm-item[data-act="cardFields"]', menu()) ? await openSub('cardFields') : null, it = wmItem(sub, name);
    if (!it) { if (menu()) window.Penumbra.colMenu.close(); return false; }
    it.focus(); keyOn(it, 'Enter');
    return await until(function () { return !!menu() && !q('.pnb-hm-item[data-act="cardFields"]', menu()) && text(q('.pnb-hm-name', menu())) === thName(name); }, 3000);
  }
  function wmRuleColor(sel) {
    var out = null;
    Array.prototype.forEach.call(document.styleSheets, function (s) { var rs; try { rs = s.cssRules; } catch (e) { return; } Array.prototype.forEach.call(rs || [], function (r) { if (r.selectorText === sel) { var c = r.style.getPropertyValue('color'); if (c) out = c; } }); });
    return out;
  }
  function wmBarLine(c) { return qa(':scope > div', c).filter(function (x) { return /margin:0 0 6px/.test(x.getAttribute('style') || ''); })[0] || null; }
  S.cwmkbd = async function () {
    await until(function () { return on() && cards().length > 3; }, 8000); await sleep(300);
    var box = document.createElement('div');
    box.innerHTML = '<div class="journal-rownote-inline"><div class="journal-rownote-item"><span class="journal-rownote-act"><button type="button">x</button></span></div></div>'
      + '<div class="pnb-card-pv is-total" style="--brand-text: rgb(1, 2, 3); --brand-primary: rgb(200, 100, 50);"><div class="pnb-card-title">T</div></div>';
    document.body.appendChild(box);
    var act = q('.journal-rownote-act', box), ttl = q('.pnb-card-title', box);
    R.info.css = { op: getComputedStyle(act).opacity, ttl: getComputedStyle(ttl).color };
    R.chk.restOpacity = getComputedStyle(act).opacity === '1';
    R.chk.totalTitle = getComputedStyle(ttl).color === 'rgb(1, 2, 3)';
    box.parentNode.removeChild(box);
    var hv = ['#pnbCardsHost .pnb-card .pnb-card-more:hover, #pnbCardsHost .pnb-card .pnb-card-more:focus-visible', '.pnb-cards-grptoggle:hover', '.pnb-cards-lane > .pnb-cards-lanehead:hover .pnb-cards-grptoggle'].map(wmRuleColor);
    R.info.hover = hv;
    R.chk.hoverTokens = hv.every(function (c) { return !!c && /^var\(--brand-text\b/.test(c.trim()); });
    var card = cards()[2], row = card.getAttribute('data-row'), tr = shownRows().filter(function (r) { return String(rowIdx(r)) === row; })[0];
    rclickWhite(card); await sleep(100);
    var ma = menu() ? acts() : null; R.info.mouseActs = ma;
    if (menu()) window.Penumbra.colMenu.close(); await sleep(50);
    R.chk.mouseSame = !!ma && ma.indexOf('cardFields') < 0 && ma.indexOf('cardsTable') >= 0;
    card.focus(); keyOn(card, 'F10', true); await sleep(100);
    var ka = menu() ? acts() : []; R.info.kbdActs = ka;
    R.chk.kbdFields = ka.indexOf('cardFields') >= 0 && ka.indexOf('cardsTable') >= 0 && !!menu() && menu().contains(document.activeElement);
    var sub = ka.indexOf('cardFields') >= 0 ? await openSub('cardFields') : null, want = [];
    var items = sub ? qa('.pnb-hm-item', sub).map(function (i) { return text(q('.pnb-hm-label', i)); }) : [];
    qa('[data-col]', card).forEach(function (v) { var n = thName(v.getAttribute('data-col')); if (!v.closest('.journal-rownote-inline') && want.indexOf(n) < 0) want.push(n); });
    R.info.fields = { items: items, want: want };
    R.chk.fieldList = items.length > 2 && same(items, want) && items.indexOf(thName('V_STATUS')) >= 0;
    if (menu()) window.Penumbra.colMenu.close(); await sleep(50);
    // V_STATUS's own menu, from the keyboard: its cell marked, the focus in it; Escape: the card
    var opened = await wmFieldMenu(card, 'V_STATUS'), m = menu(), a = m ? acts() : [];
    R.info.fieldActs = a;
    R.chk.fieldMenu = !!opened && m.contains(document.activeElement) && (a.indexOf('filterMenu') >= 0 || a.indexOf('cellFilter') >= 0) && a.indexOf('sortAsc') >= 0 && a.indexOf('hide') >= 0 && !!tr && td(tr, 'V_STATUS').classList.contains('pnb-hm-cell');
    if (m) { keyOn(document.activeElement, 'Escape'); await sleep(100); }
    R.chk.fieldEscBack = !!opened && !menu() && document.activeElement === card;
    // Filter to, by Enter: the table filters to the value, the cards follow
    var v = tr ? tdText(tr, 'V_STATUS') : null, fi = null;
    if (await wmFieldMenu(cards()[2], 'V_STATUS')) {
      fi = q('.pnb-hm-item[data-act="cellFilter"]', menu());
      if (!fi) { var fsub = await openSub('filterMenu'); fi = fsub ? q('.pnb-hm-item[data-act="cellFilter"]', fsub) : null; }
      if (fi) { fi.focus(); keyOn(fi, 'Enter'); }
    }
    function filtered() { var rs = shownRows(); return rs.length > 0 && rs.length < 200 && rs.every(function (r) { return tdText(r, 'V_STATUS') === v; }) && same(cardRows(), rs.map(rowIdx)); }
    await until(function () { return !menu() && filtered(); }, 6000);
    R.chk.fieldFilter = !!fi && !!v && filtered();
    R.info.filtered = [v, shownRows().length, cards().length];
    await runSearch(''); await until(function () { return shownRows().length === 200 && cards().length === 200; }, 6000); await sleep(200);
    // Hide this field, by Enter: off the cards, the focus on the row's card
    var c3 = cards()[3], r3 = c3.getAttribute('data-row'), hi = null;
    if (await wmFieldMenu(c3, 'V_NAME')) { hi = q('.pnb-hm-item[data-act="hide"]', menu()); if (hi) { hi.focus(); keyOn(hi, 'Enter'); } }
    await until(function () { var s = slots(); return !!s && s.fields.indexOf('V_NAME') < 0; }, 3000); await sleep(200);
    var ae = document.activeElement;
    R.info.hide = { fields: slots() && slots().fields, ae: ae && ae.className, row: ae && ae.getAttribute && ae.getAttribute('data-row'), want: r3 };
    R.chk.hideFocusRow = !!hi && slots().fields.indexOf('V_NAME') < 0 && !!ae && ae.classList.contains('pnb-card') && ae.getAttribute('data-row') === r3;
    var ub = qa('button.pnb-hm-undo').filter(function (b) { return !b.disabled; }).pop(); if (ub) { ub.click(); await sleep(500); }
    // Show as table, by Enter: the focus on the row's cell in the table
    var c1 = cards()[1], r1 = c1.getAttribute('data-row');
    c1.focus(); keyOn(c1, 'F10', true); await sleep(100);
    var stb = menu() ? q('.pnb-hm-item[data-act="cardsTable"]', menu()) : null;
    if (stb) { stb.focus(); keyOn(stb, 'Enter'); }
    await until(function () { return !on(); }, 4000); await sleep(250);
    var fe = document.activeElement, ftr = fe && fe.closest ? fe.closest('#resultsTable > tbody > tr') : null;
    R.info.tableFocus = { tag: fe && fe.tagName, cls: fe && fe.className, row: ftr ? rowIdx(ftr) : null, want: r1 };
    R.chk.tableFocusRow = !on() && !!stb && !!ftr && fe.tagName === 'TD' && String(rowIdx(ftr)) === r1;
  };
  // (wcag mod 2026-11-07) M25: the mailed card's bar has its words, as the card on screen labels it ("Field: value"); none
  // when the field is listed; a tile's as its bar's label, none when the big number shows that measure
  async function wmMail(n) {
    await until(function () { return on() && cards().length > n; }, 8000); await sleep(400);
    var b = mailBox(window.Penumbra.cards.emailHtml({ size: 'standard' })), cs = mailCards(b), sc = cards(), k = Math.min(10, cs.length, sc.length);
    var got = cs.slice(0, k).map(function (c) { var d = wmBarLine(c); return d ? text(d) : null; });
    var want = sc.slice(0, k).map(function (c) { var mt = q('.pnb-card-meter', c); return mt ? mt.getAttribute('aria-label') : null; });
    R.info.bar = { n: [cs.length, sc.length], got: got.slice(0, 4), want: want.slice(0, 4) };
    return { cs: cs, got: got, want: want };
  }
  S.cwmmail = async function () {
    var o = await wmMail(3), d0 = o.cs[0] ? wmBarLine(o.cs[0]) : null;
    R.chk.barWords = o.want.filter(Boolean).length > 3 && same(o.got, o.want);
    R.chk.barStyled = !!d0 && d0.style.fontSize === '11px' && !!d0.style.color && !!d0.previousElementSibling && d0.previousElementSibling.tagName === 'TABLE';
  };
  S.cwmmail2 = async function () {
    var o = await wmMail(3);
    R.chk.barListedSkip = o.want.filter(Boolean).length > 3 && o.cs.length > 3 && o.cs.every(function (c) { return !wmBarLine(c); });
  };
  S.pvwmail = async function () {
    var o = await wmMail(2);
    R.chk.tileWords = o.want.filter(Boolean).length > 1 && same(o.got, o.want);
  };
  S.pvwmail2 = async function () {
    var o = await wmMail(2);
    R.chk.tileSameSkip = o.want.filter(Boolean).length > 1 && o.cs.length > 2 && o.cs.every(function (c) { return !wmBarLine(c); });
  };
  // (2026-12-06, menumark; the user: "ok, now mark the right-click menus too") the cards' menus are the table's, rewritten on
  // the way: the words ("field"), Hide this field and Show only this field (the card layout's), the sorts' names, the card's own
  // items. What a View Option takes from a viewer there must be what an editor sees marked, as over the table (the kit, uhKit:
  // the colmenu suite's).
  function closeMenu() { if (window.Penumbra.colMenu.isOpen()) window.Penumbra.colMenu.close(); }
  function panelsAll() { return qa('#pnbHeadMenu, .pnb-hm-sub'); }
  // (2026-12-06, menumark) The editor's markers against what a viewer is left with, menu by menu. walk(open): every item of
  // the menu open() draws and of every list it opens (Column stats aside), by its path. place(name, open, o): the same menu
  // as a viewer with every option on, as a viewer with one off (the page's own switches: main.js applyUserViewRestrictions)
  // and as an editor with that option's box unticked. What the option takes from the viewer must be exactly what the editor
  // sees marked, with nothing else about the menu changed. tally(): a check per option over every place (uhGrouping...).
  // R: where the checks (R.chk) and what was seen (R.info) go.
  function uhKit(R) {
    // option: its View Options box, the class a viewer's page wears, the toolbar button it hides, the viewer's flag
    var OPT = {
      columns: ['viewOptionColumns', null, null, '_penumbraHideColumns'], calc: ['viewOptionCalcColumns', null, null, '_penumbraHideCalcColumns'],
      opts: ['viewOptionColOptions', null, null, '_penumbraHideColOptions'], grouping: ['viewOptionGrouping', 'restrict-grouping', 'groupTableBtn'],
      clipboard: ['viewOptionClipboard', 'restrict-clipboard', 'copyActionsBtn'], viz: ['viewOptionViz', 'restrict-viz', 'visualizeBtn'],
      pivot: ['viewOptionPivot', 'restrict-pivot', 'pivotBtn'], snapshots: ['viewOptionSnapshots', 'restrict-snapshots', 'snapshotBtn'],
      'export': ['viewOptionExport', 'restrict-export', 'downloadBtn'], search: ['viewOptionSearch', 'restrict-search', null], email: ['viewOptionEmail', null, 'emailTableBtn']
    };
    var NOTE = 'EDITORS ONLY', SUF = ' (hidden from viewers)', K = { OPT: OPT, bad: {}, marks: {}, places: 0, walks: 0, ms: 0, made: [] };
    var admin0 = window.penumbra_vars.isAdmin, flags0 = {}, boxes0 = {};
    function el(id) { return document.getElementById(id); }
    // the page this suite draws has no toolbar and no View Options: a button and a box for each option, as a report has them
    Object.keys(OPT).forEach(function (w) {
      var o = OPT[w], b, c = el(o[0]);
      if (!c) { c = document.createElement('input'); c.type = 'checkbox'; c.id = o[0]; c.style.display = 'none'; document.body.appendChild(c); K.made.push(c); }
      boxes0[o[0]] = c.checked; c.checked = true;
      if (o[2]) {
        b = el(o[2]);
        if (!b) { b = document.createElement('span'); b.id = o[2]; document.body.appendChild(b); K.made.push(b); }
        if (!jQuery(b).is(':visible')) { document.body.appendChild(b); b.style.cssText = 'display:inline-block;width:20px;height:20px;'; }
      }
      if (o[3]) { flags0[o[3]] = window[o[3]]; window[o[3]] = false; }
    });
    K.REST = ['snapshots', 'export', 'search', 'email'];   // no menu in this suite asks about these: off together
    K.as = function (who, w) {
      window.penumbra_vars.isAdmin = who === 'editor';
      Object.keys(OPT).forEach(function (k) {
        var o = OPT[k], off = w === 'boxes' || k === w || (w === 'rest' && K.REST.indexOf(k) >= 0), view = off && who !== 'editor' && w !== 'boxes';
        el(o[0]).checked = !off;
        if (o[1]) { document.body.classList.toggle(o[1], view); }
        if (o[2]) { el(o[2]).style.display = view ? 'none' : 'inline-block'; }
        if (o[3]) { window[o[3]] = view; }
      });
    };
    K.options = function () { return Object.keys(OPT).filter(function (k) { return K.REST.indexOf(k) < 0; }).concat(K.REST.length ? ['rest'] : []); };
    K.restore = function () {
      K.as('editor', null);
      window.penumbra_vars.isAdmin = admin0;
      Object.keys(flags0).forEach(function (f) { window[f] = flags0[f]; });
      Object.keys(boxes0).forEach(function (b) { if (el(b)) { el(b).checked = boxes0[b]; } });
      K.made.forEach(function (n) { if (n.parentNode) { n.parentNode.removeChild(n); } });
    };
    K.read = function (e, path) {
      var l = e.querySelector('.pnb-hm-label'), cs = l ? getComputedStyle(l) : null;
      // (the item a list opens on has the focus: jQuery UI's tooltip holds its title, and it is filled, its label in the row's colour)
      return { p: path + e.getAttribute('data-act'), m: e.classList.contains('pnb-user-hidden'), t: e.getAttribute('title') || jQuery(e).data('ui-tooltip-title') || '', a: e.getAttribute('aria-label') || '',
               l: l ? l.textContent : '', n: ((e.querySelector('.pnb-hm-note') || {}).textContent || '').trim(), sub: e.hasAttribute('aria-expanded'), off: e.getAttribute('aria-disabled') === 'true', dash: !!cs && /underline/.test(cs.textDecorationLine) && cs.textDecorationStyle === 'dashed',
               c: (cs && document.activeElement !== e) ? cs.color : null };
    };
    // the table's rows past the first few go (the menus read the data, not them): a walk lays the page out again at each list
    // it opens, and draws in a seventh of the time
    K.thin = function (n) {
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable > tbody, #groupedResultsContainer .group-content > table > tbody'), function (b) {
        Array.prototype.slice.call(b.rows).filter(function (r) { return r.style.display !== 'none'; }).slice(n).forEach(function (r) { r.parentNode.removeChild(r); });
      });
    };
    K.walk = function (open) {
      var out = [], t0 = performance.now();
      closeMenu(); open();
      (function rec(depth, path) {
        var p = panelsAll()[depth];
        if (!p) { return; }
        Array.prototype.filter.call(p.querySelectorAll('.pnb-hm-item'), function (e) { return e.getClientRects().length > 0; }).forEach(function (e) {
          var x = K.read(e, path), act = e.getAttribute('data-act');
          out.push(x);
          if (e.hasAttribute('aria-expanded') && !x.off && !/^(bdStats|stats|neststats-\d+)$/.test(act)) { e.click(); rec(depth + 1, x.p + '>'); }
        });
      })(0, '');
      closeMenu();
      K.walks++; K.ms += performance.now() - t0;
      return out;
    };
    // the same item in another place: Adjust <value>... leaves the Calculated column list for the top of the menu when that list
    // goes; Copy and Filter are lists only while two items or more are in them
    var BUNDLE = /^(copyMenu|filterMenu)$/;
    function key(x) { return x.p.replace(/^calc>(?=calcAdj)/, '').replace(/^(copyMenu|filterMenu)>/, ''); }
    function keys(w) { return w.filter(function (x) { return !BUNDLE.test(x.p); }).map(key); }
    function minus(a, b) { return a.filter(function (x, i) { return b.indexOf(x) < 0 && a.indexOf(x) === i; }).sort(); }
    K.place = async function (name, open) {
      await sleep(0);
      K.as('viewer', null); var v1 = keys(K.walk(open));
      K.as('editor', null); var e1 = K.walk(open);
      var info = { n: v1.length, plain: e1.filter(function (x) { return x.m; }).map(key) }, bad = [];
      // every box unticked on a page that is no editor's, with nothing of its own closed: no mark
      K.as('viewer', 'boxes'); info.viewer = K.walk(open).filter(function (x) { return x.m; }).map(key);
      if (info.viewer.length) { bad.push('a viewer sees marks: ' + info.viewer.join(' ')); }
      if (!v1.length) { bad.push('no menu'); }
      if (info.plain.length) { bad.push('marked with every box ticked: ' + info.plain.join(' ')); }
      // an editor's own items (none so far): a viewer has them in no case, and no option marks them
      info.editorOnly = minus(keys(e1), v1);
      var ws = K.options();
      for (var i = 0; i < ws.length; i++) { await sleep(0); one(ws[i]); }
      function one(w) {
        K.as('viewer', w); var v = K.walk(open);
        K.as('editor', w); var e = K.walk(open);
        var lost = minus(v1, keys(v)), mk = minus(keys(e.filter(function (x) { return x.m; })), []), b = [];
        if (lost.join() !== mk.join()) { b.push('not marked: [' + minus(lost, mk).join(' ') + '] marked, but viewers keep it: [' + minus(mk, lost).join(' ') + ']'); }
        if (e.map(function (x) { return x.p + '|' + x.l; }).join('\n') !== e1.map(function (x) { return x.p + '|' + x.l; }).join('\n')) { b.push('the editor\'s menu changed'); }
        e.forEach(function (x, i) {
          var y = e1[i];
          if (!y || y.p !== x.p) { return; }
          if (!x.m) { if (x.t !== y.t || x.a !== y.a || x.dash) { b.push('plain but changed: ' + x.p); } return; }
          if (BUNDLE.test(x.p)) { b.push('a list marked that viewers keep an item of: ' + x.p); }
          // (2026-12-07, marksweep) an item that only opens a list has no tooltip, marked or not: the note lay over that list, whose items
          // carry it. And a marked item's name keeps what stands beside its label ("Show column(s), 14 hidden")
          var none = x.sub && !x.off && !y.t;
          if (none ? x.t !== '' : x.t.indexOf(y.t ? y.t + ' -- ' + NOTE : NOTE) !== 0) { b.push('tooltip: ' + x.p + ' ' + JSON.stringify(x.t)); }
          if (!none && x.t.split(NOTE).length !== 2) { b.push('the note more than once: ' + x.p); }
          if (x.a !== (y.a || y.l + (y.n ? ', ' + y.n : '')) + SUF) { b.push('name: ' + x.p + ' ' + JSON.stringify(x.a)); }
          // (marksweep) amber and dashes; a greyed one keeps its grey, with the dashes
          if (!x.dash || (x.c !== null && (x.off ? x.c !== y.c : x.c === y.c))) { b.push('look: ' + x.p + ' ' + x.c); }
        });
        if (mk.length) { K.marks[w] = (K.marks[w] || []).concat(mk.map(function (k) { return name + ':' + k; })); }
        info[w] = mk.join(' ');
        if (b.length) { K.bad[w] = (K.bad[w] || []).concat(b.map(function (t) { return name + ': ' + t; })); }
      }
      if (bad.length) { K.bad.all = (K.bad.all || []).concat(bad.map(function (t) { return name + ': ' + t; })); }
      K.places++;
      (R.info.uh = R.info.uh || {})[name] = info;
      K.as('editor', null);
    };
    // must: option -> paths that have to be among its marks (place:path), so that no check passes on an empty menu
    K.tally = function (must) {
      R.info.uhBad = K.bad; R.info.uhCost = { places: K.places, walks: K.walks, ms: Math.round(K.ms) };
      R.chk.uhPlain = !K.bad.all;
      K.options().forEach(function (w) {
        var nm = 'uh' + w.charAt(0).toUpperCase() + w.slice(1), got = K.marks[w] || [], miss = (must[w] || []).filter(function (p) { return got.indexOf(p) < 0; });
        if (miss.length) { (R.info.uhMiss = R.info.uhMiss || {})[w] = miss; }
        // an option named by no list takes nothing from any menu here, and marks nothing
        R.chk[nm] = !K.bad[w] && !miss.length && (must[w] ? got.length > 0 : got.length === 0);
      });
    };
    return K;
  }
  function card0() { return cards()[0]; }
  function part(sel, from) { return function () { var e = q(sel, from ? from() : card0()); if (e) rclick(e); }; }
  function white(f) { return function () { var c = f ? f() : card0(); if (c) rclickWhite(c); }; }
  // a few rows a page (K.thin): the cards follow; the menus read the data, not the rows
  async function fewCards(K, n, ok) { K.thin(n); await until(ok, 6000); await sleep(300); }
  // the window's body past its fields: the card's own menu there
  function detWhite() { var b = q('#pnbCardDetails .pnb-cdet-body'), r = b.getBoundingClientRect(); rclick(b, { x: r.right - 6, y: r.bottom - 6 }); }
  S.cmark = async function () {
    await until(function () { return on() && cards().length > 0; }, 8000);
    var K = uhKit(R);
    try {
      await fewCards(K, 6, function () { return cards().length === 6; });
      R.info.n = cards().length; R.info.slots = slots();
      await K.place('value', part('.pnb-card-pill[data-col="V_STATUS"]'));
      await K.place('num', part('.pnb-card-val[data-col="V_AMOUNT"], [data-col="V_AMOUNT"]'));
      await K.place('date', part('[data-col="V_DATE"]'));
      await K.place('label', part('dt[data-colhead]'));
      await K.place('white', white());
      await K.place('gap', function () { var h = host(), r = h.getBoundingClientRect(); rclick(q('.pnb-cards-grid', h) || h, { x: r.right - 4, y: r.bottom - 4 }); });
      C().openDetails(card0()); await until(detOpen, 3000); await sleep(200);
      await K.place('detValue', part('.pnb-card-val[data-col="V_DATE"], dd[data-col="V_DATE"]', det));
      await K.place('detLabel', part('dt[data-colhead]', det));
      await K.place('detWhite', detWhite);
      C().closeDetails(); await sleep(150);
    } finally { K.restore(); }
    K.tally({'columns': ['value:hide', 'value:show', 'value:show>only', 'value:move>move-left', 'num:hide', 'label:hide', 'detValue:hide', 'detLabel:show>only'], 'calc': ['value:calc', 'value:calc>calc-left', 'label:calc', 'detLabel:calc>calc-end'], 'opts': ['value:options', 'value:clickFilter', 'label:options', 'detValue:options'], 'grouping': ['value:groupBy', 'value:groupCustom', 'date:groupByList', 'detLabel:groupBy'], 'clipboard': ['value:copy', 'value:copy>copy-comma', 'label:copy', 'detValue:copy'], 'viz': ['num:chartByList', 'date:chartByList', 'detValue:chartByList']});
    R.chk.uhPlaces = K.places === 9;
  };
  // grouped: the List layout's list and its cards, then Stacked bands, then a Board's lanes
  S.ggmark = async function () {
    await until(function () { return on() && cards().length > 0; }, 10000);
    var K = uhKit(R);
    function ready() { return cards().length > 0; }
    try {
      K.thin(3); await sleep(900);
      R.info.n = [cards().length];
      await K.place('listRow', function () { var it = q('#pnbGroupList .pnb-gl-item'); if (it) rclick(it); });
      await K.place('listValue', part('[data-col="V_NAME"], .pnb-card-val[data-col]'));
      window.Penumbra.groupMenu.layout('stacked', null); await until(function () { return layoutNow() === 'stacked' && grps().length > 0 && ready(); }, 8000); await sleep(500);
      var ex = q('#expandAllGroups'); if (ex) { ex.click(); await until(ready, 5000); await sleep(400); }
      K.thin(3); await sleep(900);
      R.info.n.push(cards().length);
      await K.place('band', function () { rclick(tog(0)); });
      await K.place('bandValue', part('[data-col="V_NAME"], .pnb-card-val[data-col]'));
      await K.place('bandWhite', white());
      window.Penumbra.groupMenu.layout('board', null); await until(function () { return C().board().on && lanes().length > 0 && ready(); }, 8000); await sleep(700);
      K.thin(3); await sleep(900);
      R.info.n.push(cards().length);
      await K.place('lane', function () { var h = q('.pnb-cards-grphead', lanes()[0]); if (h) rclick(q('.pnb-cards-grptoggle', h) || h); });
      await K.place('laneValue', part('[data-col="V_NAME"], .pnb-card-val[data-col]'));
      await K.place('laneWhite', white());
    } finally { K.restore(); }
    K.tally({'columns': ['listValue:hide', 'bandValue:hide', 'laneValue:hide', 'laneValue:show>only'], 'calc': ['listValue:calc', 'bandValue:calc', 'laneValue:calc>calc-right'], 'opts': ['listValue:options', 'bandValue:clickFilter', 'laneValue:options'], 'grouping': ['listRow:gBy', 'listRow:gConfigure', 'listRow:gSort', 'listRow:gUngroup', 'listValue:gConfigure', 'listValue:ungroup', 'band:gAdd', 'band:gConfigure', 'band:gUngroup', 'bandValue:ungroup', 'lane:gConfigure', 'lane:gUngroup', 'laneValue:ungroup', 'laneWhite:gConfigure', 'laneWhite:gSort', 'laneWhite:ungroup'], 'clipboard': ['listValue:copy', 'bandValue:copy', 'laneValue:copy']});
    R.chk.uhPlaces = K.places === 8;
  };
  // a pivot's tiles: a value, the row label, the tile's white space, the total, the tile's window
  S.pmark = async function () {
    await until(function () { return on() && cards().length > 0 && C().state() && C().state().pivot === true; }, 8000);
    var K = uhKit(R);
    function tile() { return cards().filter(function (c) { return !c.classList.contains('is-total'); })[0]; }
    function total() { return cards().filter(function (c) { return c.classList.contains('is-total'); })[0]; }
    try {
      await K.place('tileValue', part('.pnb-card-pvfields dd[data-pvc]', tile));
      await K.place('tileTitle', part('.pnb-card-title', tile));
      await K.place('tileWhite', white(tile));
      await K.place('total', part('.pnb-card-title', total));
      C().openDetails(tile()); await until(detOpen, 3000); await sleep(200);
      await K.place('detTile', part('.pnb-card-val[data-pvc]', det));
      await K.place('detWhite', detWhite);
      C().closeDetails(); await sleep(150);
    } finally { K.restore(); }
    K.tally({'pivot': ['tileValue:pvEdit', 'tileValue:pvExit', 'tileValue:pvFormat', 'tileTitle:pvEdit', 'tileTitle:pvLayout', 'tileWhite:pvExit', 'detTile:pvEdit', 'detWhite:pvExit']});
    R.chk.uhPlaces = K.places === 6;
  };
  try { await boot(); if (S[SCN]) await S[SCN](); else throw new Error('no scenario ' + SCN); }
    catch (e) { R.fail = String(e && e.stack || e); }
    R.errors = (window.__errors || []).filter(function (x) { return !/ResizeObserver/.test(String(x)); });
    window.__HCRESULT = R; window.__HCDONE = true;
  })();
})();
