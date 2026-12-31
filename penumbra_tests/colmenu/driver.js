// colmenu suite - page half (2026-10-16). The table header's right-click menu
// (js/penumbra_colmenu.js) on the REAL main.js + column options / calculated column /
// column width modules, saveconf fixture (300 rows; shown V_ID V_NAME V_AMOUNT V_DATE
// V_LINK V_STATUS; hidden H_*). g* scenarios open grouped by H_GROUP.
//   mflat     the menu, sort, move (+ Undo, the Settings tip once), hide, show here
//   mkbd      from the keyboard: placed under the header, arrows, Enter, Escape
//   mopts     column options popover, freeze, widths
//   mcalc     a calculated column, its formula seeded, placed beside the column
//   mgroupby  group by this column from the flat table
//   gmenu     the grouped view: sort every group, move / hide in every group, regroup, ungroup
//   mrestr    Column Organization closed to the viewer: sort only
//   mexcl     a cell, '#', a snapshot comparison keep the browser's menu (guards)
// window.show_text is stubbed: what the menu posts is recorded and drawn as a plain
// card (the real stack shows three and queues the rest).
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {} };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
    if (/^g/.test(SCN) && !(await until(function () { return document.querySelectorAll('#groupedResultsContainer tbody tr td').length > 0; }, 20000))) throw new Error('no grouped view');
    await sleep(600);
    window.__toasts = [];
    window.__realShow = window.show_text;   // (2026-12-17, undoclean) the page's own notices, for mundon
    window.show_text = function (html) {
      window.__toasts.push(String(html));
      var d = document.createElement('div'); d.className = 'zz-toast'; d.innerHTML = String(html); document.body.appendChild(d);
    };
  }
  function A() { return (window.Penumbra && window.Penumbra.headerMenu) || null; }
  function fth(name) { return document.querySelector('#tableHeader th[data-colname="' + name + '"]'); }
  function gth(name) { return document.querySelector('#groupedResultsContainer table thead th[data-colname="' + name + '"]'); }
  function rclick(el, kbd) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    var ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: kbd ? 0 : 2,
      clientX: kbd ? 0 : Math.round(r.left + 6), clientY: kbd ? 0 : Math.round(r.top + 6) });
    return !el.dispatchEvent(ev);   // true = the default (the browser's menu) was prevented
  }
  function menu() { return document.getElementById('pnbHeadMenu'); }
  // (round 13) the menu and the lists open beside it are panels of their own
  function panelsAll() { return Array.prototype.slice.call(document.querySelectorAll('#pnbHeadMenu, .pnb-hm-sub')); }
  function item(act) { var ps = panelsAll(); for (var i = 0; i < ps.length; i++) { var x = ps[i].querySelector('[data-act="' + act + '"]'); if (x) return x; } return null; }
  function subPanel() { var s = document.querySelectorAll('.pnb-hm-sub'); return s.length ? s[s.length - 1] : null; }
  // (2026-11-03, pgflt) Filter to this page joins the Filter lists, the '#' heading's menu and the last-page row's: the
  // older checks' exact lists read the menus without it (PG_HIDE), mpage reads it
  var PG_HIDE = true;
  function subActs() { var p = subPanel(); return p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hm-item' + (PG_HIDE ? ':not([data-act="pageFilter"])' : '')), function (e) { return e.getAttribute('data-act'); }) : []; }
  function subLabels() { var p = subPanel(); return p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hm-item' + (PG_HIDE ? ':not([data-act="pageFilter"])' : '') + ' .pnb-hm-label'), function (e) { return e.textContent; }) : []; }
  // (round 21) the Column stats list's facts, label -> value
  function infoMap() { var p = subPanel(), o = {}; if (p) Array.prototype.forEach.call(p.querySelectorAll('.pnb-hm-info'), function (d) { o[d.querySelector('.pnb-hm-info-k').textContent] = d.querySelector('.pnb-hm-info-v').textContent; });
    // (2026-12-12, dupclick, statclick) the lines that filter
    if (p) Array.prototype.forEach.call(p.querySelectorAll('.pnb-hm-item[data-act^="stats-"]:not([data-act^="stats-top-"])'), function (e) { o[e.querySelector('.pnb-hm-label').textContent] = e.querySelector('.pnb-hm-note').textContent; });
    return o; }
  function anyHead() { var ps = panelsAll(); for (var i = ps.length - 1; i >= 0; i--) { var h = ps[i].querySelector('.pnb-hm-head'); if (h) return h; } return null; }
  function allItems() { var out = []; panelsAll().forEach(function (p) { out = out.concat(Array.prototype.slice.call(p.querySelectorAll('.pnb-hm-item'))); }); return out; }
  function acts() { var m = menu(); return m ? Array.prototype.map.call(m.querySelectorAll('.pnb-hm-item' + (PG_HIDE ? ':not([data-act="pageFilter"])' : '')), function (e) { return e.getAttribute('data-act'); }) : []; }
  function closeMenu() { if (window.Penumbra && window.Penumbra.colMenu) window.Penumbra.colMenu.close(); }
  // (round 12) the lists under one item: an act inside one is reached through its parent
  var SUBS = { 'move-left': 'move', 'move-right': 'move', 'move-start': 'move', 'move-end': 'move', 'move-swap': 'move',
    only: 'show', showAll: 'show', 'calc-left': 'calc', 'calc-right': 'calc', 'calc-start': 'calc', 'calc-end': 'calc',
    calcEdit: 'calc', calcDup: 'calc', calcRemove: 'calc', calcAdj: 'calc',   // (2026-10-19, calcadj round 3) one Calculated column entry; round 5: Duplicate
    fit: 'width', fitAll: 'width', fitPage: 'width', resetWidth: 'width', resetWidths: 'width',
    groupBy: 'groupByList' };   // (2026-10-26, delimgroup) a column with buckets: Group by is a list, As is in it   // (round 33) the Reset list went
  // (2026-10-27, copymenu) the menu's copies are one list, Copy: This value, This row, Column name, Distinct values (its
  // delimiters in a list of its own) and (copymenu 2) Link to this view - reached through it, a delimiter two levels down
  ['cellCopy', 'copyRow', 'copyName', 'copy', 'copyViewLink'].forEach(function (a) { SUBS[a] = 'copyMenu'; });
  // (2026-10-27, fltmenu) a cell's filters are one list, Filter; Copy gains This nested table and Distinct column groups
  ['cellFilter', 'cellExclude', 'cellAtLeast', 'cellAtMost', 'clickFilter'].forEach(function (a) { SUBS[a] = 'filterMenu'; });
  ['copyNestedTable', 'copyGroups'].forEach(function (a) { SUBS[a] = 'copyMenu'; });
  ['copy-space', 'copy-comma', 'copy-semicolon', 'copy-pipe', 'copy-tab', 'copy-newline', 'copy-other', 'copySplit'].forEach(function (a) { SUBS[a] = 'copy'; });
  function sub(act) { var it = item(act); if (!it || it.getAttribute('aria-disabled') === 'true') return false; it.click(); return true; }
  function reach(act) { if (!item(act) && SUBS[act]) { reach(SUBS[act]); sub(SUBS[act]); } return item(act); }
  async function choose(el, act) {
    closeMenu();
    rclick(el);
    var it = reach(act);
    if (!it || it.getAttribute('aria-disabled') === 'true') { closeMenu(); return false; }
    it.click();
    await sleep(450);
    return true;
  }
  function shownNames(sel) {
    return Array.prototype.filter.call(document.querySelectorAll(sel || '#tableHeader th[data-colname]'), function (t) { return t.style.display !== 'none' && t.getAttribute('data-column') !== '#'; })
      .map(function (t) { return t.getAttribute('data-colname'); });
  }
  function allNames() { return Array.prototype.map.call(document.querySelectorAll('#tableHeader th[data-colname]'), function (t) { return t.getAttribute('data-colname'); }); }
  function prefs() { try { var p = JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}'); return p.lrfix || {}; } catch (e) { return {}; } }
  function searchVal() { return document.getElementById('tableSearch').value; }
  function lastToast() { return window.__toasts.length ? window.__toasts[window.__toasts.length - 1] : ''; }
  function hdrIndex(name) {
    return Array.prototype.slice.call(document.querySelectorAll('#resultsTable thead th')).findIndex(function (t) { return t.dataset.colname === name; });
  }
  function colTexts(name, n) {
    var i = hdrIndex(name);
    if (i < 0) return [];
    return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody tr')).filter(function (tr) { return tr.style.display !== 'none'; })
      .slice(0, n || 60).map(function (tr) { return tr.children[i] ? tr.children[i].textContent.trim() : null; });
  }
  function rowsOk(name, n) {
    var i = hdrIndex(name);
    if (i < 0) return false;
    var trs = Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody tr')).filter(function (tr) { return tr.style.display !== 'none'; }).slice(0, n);
    return trs.length === n && trs.every(function (tr) {
      var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1];
      return r && tr.children[i] && tr.children[i].textContent.trim() === String(r[name]);
    });
  }
  // (2026-12-12, copies) the copies scenarios' reading of the page
  function copiesKit() {
    var rows = window.__rowsFixture;
    function key(v) { return String(v).trim().toLowerCase(); }
    return {
      search: function (t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.parentNode.removeChild(a); },
      flat: function () { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).map(function (tr) { return rows[parseInt(tr.cells[0].textContent, 10) - 1]; }); },
      want: function (of, ok, col) { var c = Object.create(null), k = col || 'V_NAME'; of.forEach(function (r) { var v = key(r[k]); if (v) c[v] = (c[v] || 0) + 1; }); return of.filter(function (r) { var v = key(r[k]); return ok(v ? c[v] : 0); }); },
      count: function (q) { var r = window._penumbraSearchAPI.countMatchingRows(q); return r ? r.matching : null; }
    };
  }
  async function statRun(view) {
    var rows = window.__rowsFixture, K = copiesKit();
    function th(c) { return view === 'flat' ? fth(c) : gth(c); }
    function text(v) { return String(v).replace(/^@@HTML/, '').replace(/<[^>]*>/g, '').trim(); }
    function num(v) { var s = text(v).replace(/[$,%]/g, ''); return /^\(/.test(s) ? -parseFloat(s.slice(1)) : parseFloat(s); }
    function shownIdx() {
      var sel = view === 'flat' ? '#resultsTable > tbody > tr' : '#groupedResultsContainer tbody tr', out = {};
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (tr) {
        if (tr.classList.contains('search-hidden') || !tr.cells[0]) return;
        var i = parseInt(tr.cells[0].textContent, 10); if (i) out[i - 1] = 1;
      });
      return Object.keys(out).map(Number).sort(function (a, b) { return a - b; });
    }
    function idx(ok, base) { var o = []; rows.forEach(function (r, i) { if ((!base || base(r, i)) && ok(r, i)) o.push(i); }); return o; }
    var bad = [], done = {};
    async function go(col, act, label, figure, want, start, keep) {
      K.search(start || ''); await sleep(900);
      closeMenu(); rclick(th(col)); sub('stats');
      var it = item(act), v = infoMap()[label], tip = it && it.getAttribute('title'), aria = it && it.getAttribute('aria-label');
      if (it) it.click();
      await sleep(900);
      var got = shownIdx(), ok = !!it && v === figure && JSON.stringify(got) === JSON.stringify(want) && !!tip && aria === label + ': ' + v && (!keep || searchVal().indexOf(keep) >= 0);
      done[col + ' ' + label + (start ? ' beside' : '')] = { v: v, n: got.length, want: want.length, box: searchVal() };
      if (!ok) bad.push(col + ' ' + label + (start ? ' beside ' + start : ''));
      return ok;
    }
    var blank = function (r) { return text(r.V_NAME) === ''; }, counts = {};
    rows.forEach(function (r) { var k = text(r.V_NAME).toLowerCase(); counts[k] = (counts[k] || 0) + 1; });
    var blanks = idx(blank), once = idx(function (r) { return !blank(r) && counts[text(r.V_NAME).toLowerCase()] === 1; });
    R.chk.statEmpty = await go('V_NAME', 'stats-empty', 'Empty', String(blanks.length), blanks);
    R.chk.statFilled = await go('V_NAME', 'stats-filled', 'With a value', String(300 - blanks.length), idx(function (r) { return !blank(r); }));
    R.chk.statOnce = await go('V_NAME', 'stats-once', 'Appear once', String(once.length), once);
    var lo = -2500.125, lo2 = -2500.13, hi = 9999999.999;
    var low = idx(function (r) { return num(r.V_AMOUNT) === lo2; }), top = idx(function (r) { return num(r.V_AMOUNT) === hi; });
    R.chk.statMin = await go('V_AMOUNT', 'stats-min', 'Smallest', '-2,500.13', low);
    R.chk.statMax = (await go('V_AMOUNT', 'stats-max', 'Largest', '10,000,000', top)) && top.length === 2;
    // the same rounded figure, another number: with row 10 out, the three texts of -2500.125
    var b10 = function (r, i) { return i !== 9; };
    R.chk.statTies = await go('V_AMOUNT', 'stats-min', 'Smallest', num('-2500.125').toLocaleString(undefined, { maximumFractionDigits: 2 }), idx(function (r) { return num(r.V_AMOUNT) === lo; }, b10), '# != 10', '# != 10');
    R.chk.statPct = (await go('V_STATUS', 'stats-min', 'Smallest', '-3.46', [4, 90])) && (await go('V_STATUS', 'stats-max', 'Largest', '112.5', [6]));
    R.chk.statDates = (await go('V_DATE', 'stats-min', 'Earliest', view === 'flat' ? '2001-01-05' : '01/05/2001', [2, 140])) && (await go('V_DATE', 'stats-max', 'Latest', '2031-12-31', [11]));
    // beside the rest of the box: an "or" in parentheses, the column's own condition as Duplicates leaves it
    var orq = 'V_AMOUNT = "$1007.50" or V_AMOUNT = "$1030.50"', base = function (r) { return r.V_AMOUNT === '$1007.50' || r.V_AMOUNT === '$1030.50'; };
    R.chk.statBeside = (await go('V_NAME', 'stats-filled', 'With a value', '1', [30], orq, '(' + orq + ')')) && (await go('V_NAME', 'stats-empty', 'Empty', '1', [7], orq, '(' + orq + ')'))
      && (await go('V_NAME', 'stats-once', 'Appear once', '6', [4, 5, 6, 8, 9, 10], '# < 15 and # > 1', '# < 15'));
    R.info.stat = { bad: bad, done: done };
    // lines to read: a count of 0, a click that keeps every row, a copies condition in the box
    K.search(''); await sleep(900);
    closeMenu(); rclick(th('V_ID')); sub('stats');
    var t1 = !item('stats-empty') && !item('stats-filled') && !item('stats-once') && infoMap()['Appear once'] === undefined && infoMap()['Unique'] === 'all';
    K.search('V_STATUS = "-3.456%"'); await sleep(900);
    closeMenu(); rclick(th('V_STATUS')); sub('stats');
    var t2 = !item('stats-min') && !item('stats-max') && !item('stats-once') && infoMap()['Appear once'] === 'none' && infoMap()['Smallest'] === '-3.46';
    K.search('V_NAME:copies > 1'); await sleep(900);
    closeMenu(); rclick(th('V_AMOUNT')); sub('stats');
    var t3 = !item('stats-min') && infoMap()['Smallest'] !== undefined;
    closeMenu();
    R.info.read = [t1, t2, t3];
    R.chk.statRead = t1 && t2 && t3;
  }
  // the line boxes a cell's text lays out in
  function lines(el) {
    var r = document.createRange(); r.selectNodeContents(el);
    var tops = {}; Array.prototype.forEach.call(r.getClientRects(), function (x) { if (x.width > 0) tops[Math.round(x.top)] = 1; });
    return Object.keys(tops).length;
  }
  function sorted(a, dir) {
    return a.length > 20 && a.every(function (v, j) { if (j === 0) return true; var c = a[j - 1].localeCompare(v); return dir === 'asc' ? c <= 0 : c >= 0; });
  }
  // (2026-10-20, grpmenu / grpauto) the group menu and the layout's auto choice
  function L() { var H = window.Penumbra && window.Penumbra.groupLayoutHost; return H ? H.get() : null; }
  function glOn() { var G = window.Penumbra && window.Penumbra.groupList; return !!(G && G.state().on); }
  function GM() { return (window.Penumbra && window.Penumbra.groupMenu) || null; }
  function grouped() { return document.body.classList.contains('group-mode-active'); }
  function tops() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper')); }
  function topKeys() { return tops().filter(function (w) { return !w.classList.contains('search-hidden'); }).map(function (w) { return w.getAttribute('data-group-key'); }); }
  function gw(key) { return tops().filter(function (w) { return w.getAttribute('data-group-key') === key; })[0] || null; }
  function bandEl(key) { var w = gw(key); return w ? w.querySelector(':scope > .group-header') : null; }
  function listRow(name) { return Array.prototype.filter.call(document.querySelectorAll('#pnbGroupList .pnb-gl-item'), function (r) { var n = r.querySelector('.pnb-gl-name'); return !!n && n.textContent === name; })[0] || null; }
  function levelsNow() { var G = GM(), w = tops()[0], i = (G && w) ? G.info(w) : null; return i ? i.levels.join() : ''; }
  async function groupedBy(col, n) {
    return await until(function () { return grouped() && !!A() && A().groupingColumn() === col && (n == null || tops().length === n); }, 15000);
  }
  async function flat() { if (A() && grouped()) A().ungroup(); return await until(function () { return !grouped(); }, 15000); }
  // the status bar chip's / the header menu's one-click Group by (penumbraGroupByColumn)
  async function oneClick(col, n) { window.Penumbra.groupByColumn(col); var ok = await groupedBy(col, n); await sleep(350); return ok; }
  function snipAction(name, value) { var a = $('<a class="snippet-action"></a>').attr('data-action-name', name).attr('data-action-value', value); $('#reportSnippetOutput').append(a); a.trigger('click'); a.remove(); }
  // a submenu's item: the menu on el, the list beside `parent`, then `act`
  async function chooseIn(el, parent, act) {
    closeMenu();
    rclick(el);
    if (!sub(parent)) { closeMenu(); return false; }
    var it = item(act);
    if (!it || it.getAttribute('aria-disabled') === 'true') { closeMenu(); return false; }
    it.click();
    await sleep(450);
    return true;
  }
  // (2026-10-27, copymenu) a heading's name as the menu reads it (no sort arrows, grips or screen-reader words), and This row
  // as its rule says: the heading row's shown named columns ('#' aside), each "Name: text", a text of several lines indented
  // under it; val(h, td) for a cell of its own (undefined: its text; null: left out)
  function headLabel(h) {
    var c = h.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.sort-icon, .sr-only, button, [aria-hidden="true"], [class*="grip"]'), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    return (c.textContent || '').replace(/\s+/g, ' ').trim() || h.getAttribute('data-colname');
  }
  function rowWant(tr, heads, val) {
    var out = [];
    Array.prototype.forEach.call(heads, function (h) {
      var nm = h.getAttribute('data-colname');
      if (nm === null || nm === '#' || h.style.display === 'none') return;
      var c = tr.querySelector('td[data-column="' + h.getAttribute('data-column') + '"]');
      if (!c) return;
      var v = val ? val(h, c) : undefined;
      if (v === null) return;
      if (v === undefined) v = String(c.innerText || c.textContent || '').trim();
      out.push(headLabel(h) + ': ' + String(v).replace(/\r?\n/g, '\n  '));
    });
    return out;
  }
  // the Undo button of the newest notice whose text matches re
  function undoBtn(re) {
    var ts = Array.prototype.slice.call(document.querySelectorAll('.zz-toast')).filter(function (t) { return re.test(t.textContent); });
    return ts.length ? ts[ts.length - 1].querySelector('.pnb-hm-undo') : null;
  }
  function rdown(el) { var r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: Math.round(r.left + 6), clientY: Math.round(r.top + 6) })); }
  function keyOn(k) { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }

  // (2026-10-25, nestgb2) gnnestbd / gchipnest: the nested-table columns (mk_harness: H_TEXT's tables from row 7, H_JSON's,
  // H_ENT's sharing SUB_NAME with H_JSON's, H_NULL's empty) and their tables' columns as the band menu and the chip list them
  // (the header menu's and Quick actions' order): by the column's place in the table, each one's tables' in their own order,
  // a name two tables share once - the grouping dialog's Nested Table Columns holds the same names, in the order its rows show them
  var NB_COLS = ['H_TEXT', 'H_JSON', 'H_ENT', 'H_NULL'];
  var NB_OWN = { H_TEXT: ['NOTE_KIND', 'NOTE_DAYS'], H_JSON: ['SUB_ID', 'SUB_AMT', 'SUB_NAME'], H_ENT: ['ENT_KIND', 'SUB_NAME'], H_NULL: [] };
  // (2026-11-26, nestqual) since jsonsweep2 U2 (e42ff7e, 2026-11-19) a name two nested-table columns share is no longer one
  // pooled field: each table's is its own, PARENT.KEY (H_JSON.SUB_NAME, H_ENT.SUB_NAME), in its own table's place. The
  // sharing is the result's, not the shown columns': with H_ENT hidden H_JSON's stays H_JSON.SUB_NAME (the bare name, which
  // reads every table holding it, is the grouping dialog's alone)
  function nbName(c, s) { return NB_COLS.filter(function (o) { return NB_OWN[o].indexOf(s) >= 0; }).length > 1 ? c + '.' + s : s; }
  var NB_SUB = 'H_JSON.SUB_NAME';   // (nestqual) SUB_NAME as the band menu and the chip offer it for H_JSON's tables
  function nbWant(cols) {
    var hdr = allNames(), out = [];
    cols.slice().sort(function (a, b) { return hdr.indexOf(a) - hdr.indexOf(b); }).forEach(function (c) { NB_OWN[c].forEach(function (s) { var q = nbName(c, s); if (out.indexOf(q) < 0) out.push(q); }); });
    return out;
  }
  // the groups on screen: each top group's key, its rows (its own table's, never a nested table's) and the groups below it
  function nbRows(w) { return Array.prototype.filter.call(w.querySelectorAll('tbody > tr'), function (tr) { return !tr.closest('.nested-json-container'); }).length; }
  function nbShape() {
    return tops().map(function (w) {
      var kids = Array.prototype.map.call(w.querySelectorAll('.group-wrapper[data-group-depth="1"]'), function (x) { return x.getAttribute('data-group-key') + '=' + nbRows(x); }).sort();
      return w.getAttribute('data-group-key') + '=' + nbRows(w) + '[' + kids.join(';') + ']';
    }).sort().join('|');
  }
  // the same levels through the grouping dialog, from the flat table: each level from its own picker (a nested field from
  // level 1's Nested Table Columns), none below them, Stacked picked - the groups it makes ('' when a pick is not there)
  async function nbDialog(levels) {
    await flat();
    $('#groupTableBtn').trigger('click');
    await sleep(400);
    var ids = ['groupingColumnSelector', 'groupingColumnSelector2', 'groupingColumnSelector3'], ok = true;
    for (var k = 0; k < ids.length && ok; k++) {
      var it = document.querySelector('#' + ids[k] + ' .pcs-dropdown ' + (k < levels.length ? '.pcs-item[data-value="' + levels[k] + '"]' : '.pcs-item-none'));
      if (it) { $(it).trigger('click'); await sleep(150); } else if (k < levels.length) { ok = false; }
    }
    var st = document.querySelector('#groupLayoutRow input[value="stacked"]');
    if (st) st.click();
    if (!ok) { $('#groupingLightbox').hide(); return ''; }
    $('#confirmGroupingBtn').trigger('click');
    var g = await until(function () { return levelsNow() === levels.join(); }, 15000);
    await sleep(500);
    $('#groupingLightbox').hide();
    return g ? nbShape() : '';
  }
  // an open list's entries in order: items by their act, headings by their text, separators '-'
  function nbSeq() {
    var p = subPanel();
    return p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hm-sep, .pnb-hm-head, .pnb-hm-item'), function (e) {
      return e.classList.contains('pnb-hm-sep') ? '-' : (e.classList.contains('pnb-hm-head') ? 'H:' + e.textContent : e.getAttribute('data-act'));
    }) : [];
  }

  // (2026-12-06, glkeep) ggkeep / ggkeep2 / ggkjrn / ggkcmp: a row of a grouped view followed over a change that draws the view again.
  // keeps() is one check: the group's box scrolled to its middle (o.side: sideways too), a row to follow (o.row(rows): by
  // default the first in sight), the change made (act(row): true when it was), and the row found again within 2 px of where it
  // was on screen.
  function gkKit() {
    var GL = window.Penumbra && window.Penumbra.groupList, K = { P: null };   // P: the group under test, by its path
    K.pathOf = function (w) { return w.getAttribute('data-group-path') || w.getAttribute('data-group-key'); };
    K.wraps = function () { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper')); };
    K.wrap = function (p) { return K.wraps().filter(function (w) { return K.pathOf(w) === p; })[0] || null; };
    K.box = function (p) { var w = K.wrap(p); return w ? w.querySelector(':scope > .group-content') : null; };
    // its heading (a branch drawn as one table shows its first group's)
    K.th = function (n) {
      var b = K.box(K.P), hs = b ? Array.prototype.slice.call(b.querySelectorAll('thead th[data-colname="' + n + '"]')) : [];
      return hs.filter(function (h) { return h.getClientRects().length > 0; })[0] || hs[0] || null;
    };
    K.cellIn = function (row, n) {
      var h = row.closest('table').querySelector(':scope > thead th[data-colname="' + n + '"]');
      return h ? row.querySelector(':scope > td[data-column="' + h.getAttribute('data-column') + '"]') : null;
    };
    K.shown = function (n) { return shownNames().indexOf(n) !== -1; };
    // a row by its data index; a snapshot comparison's rows have none: by its V_ID
    K.ROWS = 'tr[data-row-index], tr[data-pnb-src-index]';
    K.idOf = function (r) { var x = r.getAttribute('data-row-index'), c = x === null ? K.cellIn(r, 'V_ID') : null; return x !== null ? x : (c ? 'id ' + c.textContent.trim() : null); };
    K.rowBy = function (bx, id) { return (bx && id !== null) ? Array.prototype.filter.call(bx.querySelectorAll(K.ROWS), function (r) { return K.idOf(r) === id; })[0] || null : null; };
    K.inSight = function (bx) {
      // (under the heading's cells: they stick, the thead itself goes with the rows)
      var b = bx.getBoundingClientRect(), hd = Array.prototype.filter.call(bx.querySelectorAll('thead th'), function (h) { return h.getClientRects().length > 0; })[0];
      var t = Math.max(b.top, hd ? hd.getBoundingClientRect().bottom : b.top, 0), e = Math.min(b.bottom, window.innerHeight);
      return Array.prototype.filter.call(bx.querySelectorAll(K.ROWS), function (r) { var x = r.getBoundingClientRect(); return x.height > 0 && x.bottom > t + 1 && x.top < e - 1; });
    };
    K.search = async function (q) {
      var h0 = window.__HC_HIDES || 0;
      window.Penumbra.findHost.runSearch(q);
      await until(function () { return (window.__HC_HIDES || 0) > h0; }, 8000);
      await sleep(400);
    };
    // the List layout, its biggest group selected
    K.list = async function () {
      var band = tops()[0] ? tops()[0].querySelector(':scope > .group-header') : null, lst = band ? await choose(band, 'gList') : false;
      await until(glOn, 5000); await sleep(300);
      var best = null;
      K.wraps().forEach(function (w) { var n = w.querySelectorAll(':scope > .group-content > table > tbody > tr[data-row-index]').length; if (!best || n > best.n) { best = { n: n, p: K.pathOf(w) }; } });
      K.P = best ? best.p : null;
      if (GL && K.P !== null) { GL.select(K.P); }
      await sleep(600);
      R.info.list = { sw: lst, on: glOn(), best: best, cols: shownNames().join() };
    };
    // (o.noAnc: as in a browser that does not hold a scrolled box's place by itself when rows above it go - Safari;
    // o.at(bx): the box's scroll, its middle by default)
    K.keeps = async function (name, act, o) {
      o = o || {};
      var bx = K.box(K.P), info = R.info[name] = { p: K.P }, na = null;
      if (!bx) { R.chk[name] = false; return; }
      if (o.noAnc) { na = document.createElement('style'); na.textContent = '* { overflow-anchor: none !important; }'; document.head.appendChild(na); }
      if (o.into) { bx.scrollIntoView({ block: 'center' }); await sleep(60); }
      if (o.part) { window.scrollBy(0, bx.getBoundingClientRect().bottom - o.part); await sleep(60); }
      bx.scrollTop = o.at ? o.at(bx) : Math.round((bx.scrollHeight - bx.clientHeight) / 2);
      bx.scrollLeft = o.side ? Math.round((bx.scrollWidth - bx.clientWidth) / 2) : 0;
      await sleep(200);
      var rows = K.inSight(bx), row = o.row ? o.row(rows) : rows[0];
      info.over = bx.scrollHeight - bx.clientHeight; info.overX = bx.scrollWidth - bx.clientWidth; info.st0 = [bx.scrollTop, bx.scrollLeft];
      if (!row) { R.chk[name] = false; if (na) { na.remove(); } return; }
      var ri = K.idOf(row), r0 = row.getBoundingClientRect(), did = false;
      try { did = await act(row); } catch (e) { info.err = String(e); }
      await sleep(800);
      var b1 = K.box(K.P), el1 = K.rowBy(b1, ri), r1 = el1 ? el1.getBoundingClientRect() : null;
      info.did = did; info.ri = ri; info.st1 = b1 ? [b1.scrollTop, b1.scrollLeft] : null; info.again = !!el1 && el1 !== row;
      info.y = [Math.round(r0.top), r1 ? Math.round(r1.top) : null]; info.x = [Math.round(r0.left), r1 ? Math.round(r1.left) : null];
      if (na) { na.remove(); }
      // (again: the row is a new one, the view was drawn again)
      R.chk[name] = did === true && !!r1 && info.again && info.over > 100 && info.st0[0] > 50 && Math.abs(r1.top - r0.top) <= 2 && (!o.side || (info.st0[1] > 50 && Math.abs(r1.left - r0.left) <= 2));
    };
    return K;
  }
  // (2026-12-16, headsel) Whole columns by their headings: the cell selection module loaded, a drag from one heading to the
  // last named (names of the flat table's headings, or headings), Ctrl+click, an item run as a click runs it (its press first),
  // what a copy put on the clipboard (the copy event the browser would send), the menu's title and the line under it.
  async function hsKit() {
    if (!(window.Penumbra && window.Penumbra.cellSel)) {
      var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
      var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
    }
    if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
    var CS = window.Penumbra.cellSel, K = { CS: CS, RT: document.getElementById('resultsTable') };
    function el(x) { return typeof x === 'string' ? fth(x) : x; }
    function fire(type, x, ctrl) {
      var r = x.getBoundingClientRect();
      x.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0, buttons: (type === 'mousedown' || type === 'mousemove') ? 1 : 0, clientX: r.left + 8, clientY: r.top + 8, ctrlKey: !!ctrl }));
    }
    function text(sel) { var t = menu() && menu().querySelector(sel); return t ? t.textContent : ''; }
    K.drag = async function () {
      closeMenu(); CS.clear();
      var l = Array.prototype.map.call(arguments, el), z = l[l.length - 1];
      fire('mousedown', l[0]); l.slice(1).forEach(function (x) { fire('mousemove', x); }); fire('mouseup', z); fire('click', z === l[0] ? z : z.parentNode);
      await sleep(60); return CS.count();
    };
    K.ctrl = async function (x) { x = el(x); fire('mousedown', x, true); fire('mouseup', x, true); fire('click', x, true); await sleep(40); return CS.count(); };
    K.cols = function () { return A().layout().cols; };
    K.id = function (name) { var c = K.cols().filter(function (x) { return x.colName === name; })[0]; return c ? String(c.colId) : null; };
    K.shownIds = function () { return K.cols().filter(function (c) { return c.visible; }).map(function (c) { return String(c.colId); }); };
    K.shownNames = function () { return K.cols().filter(function (c) { return c.visible; }).map(function (c) { return c.colName; }); };
    K.trs = function () { return Array.prototype.filter.call(K.RT.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length; }); };
    K.cellOf = function (tr, name) { return tr ? tr.querySelector('td[data-column="' + K.id(name) + '"]') : null; };
    K.cell = function (r, name) { return K.cellOf(K.trs()[r], name); };
    K.title = function () { return text('.pnb-hm-name'); };
    K.stats = function () { return text('.pnb-hm-stats'); };
    K.lab = function (it) { var x = it && it.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; };
    K.note = function (it) { var x = it && it.querySelector('.pnb-hm-note'); return x ? x.textContent : ''; };
    K.tip = function (it) { if (!it) return ''; var t = it.getAttribute('title'), d = it.getAttribute('aria-describedby'), n = d ? document.getElementById(d) : null; return t || (n ? n.textContent : ''); };
    K.run = async function (act) { var it = item(act); if (!it || it.getAttribute('aria-disabled') === 'true') return false; fire('mousedown', it); it.click(); await sleep(400); return true; };
    K.copied = async function (fn) {
      var got = { text: '', html: '' }, f = document.execCommand;
      document.execCommand = function (c) {
        if (c !== 'copy') return f.apply(document, arguments);
        var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
        document.dispatchEvent(ev); got.text = dt.getData('text/plain'); got.html = dt.getData('text/html'); return true;
      };
      try { await fn(); } finally { document.execCommand = f; }
      return got;
    };
    K.key = function (k, o) { var ev = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); (document.activeElement || document.body).dispatchEvent(ev); return ev; };
    K.focusActive = function () { if (CS.active()) CS.active().focus(); };
    return K;
  }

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

  // (2026-12-06, presetgate; the user, of the presets an author shared with the report: "Hide them all") The Presets list of a
  // right-click menu, as each person gets it. preKit(R): this page's uhKit over Pivot / Crosstab, Grouping and the two together
  // (its 'rest'), with a pivot and a grouping preset of this person's own and one of each shared with the report. The preset
  // server is a function here: .server its rows, .asked how often it was called. The page needs js/penumbra_presets.js and a
  // report id (run.py: &pre=1&id=).
  function preKit(R) {
    var K = uhKit(R), P = window.PenumbraPresets, id = P.reportId();
    var pv = { rows: ['V_STATUS'], cols: [], vals: 'H_AMT', agg: 'sum', aggs: ['sum'] };
    function gr(col) { return { v: 1, levels: [col], agg: null, sort: 'label|asc', limit: null, startDepth: 0 }; }
    K.REST = ['pivot', 'grouping'];
    K.options = function () { return K.REST.concat(['rest']); };
    K.PV = [{ ns: 'pivot', name: 'Team pivot', data: pv, created_by: 'author' }]; K.GR = [{ ns: 'group', name: 'Team grouping', data: gr('H_GROUP2'), created_by: 'author' }];
    K.server = K.PV.concat(K.GR);
    K.asked = 0;
    P.shared._setTransport(function (method, url, body, cb) {
      var rows = K.server;
      K.asked++;
      setTimeout(function () { cb(200, { status: 'success', data: rows, can_write: false, can_manage: false, sharing: false, me: 'reader' }); }, 60);
    });
    K.own = function (pivots, groupings) {
      P.remove(P.NS.PIVOT, id, 'My pivot'); P.remove(P.NS.GROUP, id, 'My grouping');
      if (pivots) { P.save(P.NS.PIVOT, id, 'My pivot', pv); }
      if (groupings) { P.save(P.NS.GROUP, id, 'My grouping', gr('V_STATUS')); }
    };
    K.own(true, true);
    // a page that has not asked for the shared presets yet; warm: one that has them, and asks no more (uhKit walks at once)
    K.fresh = function () { P.shared._reset(); P.shared._setTtl(30000); K.asked = 0; };
    K.warm = async function () { K.fresh(); P.shared._setTtl(3600000); P.shared.fetch(id, true, null); await until(function () { return !!P.shared.state(id).ts; }, 3000); };
    // the menu open() draws: its Presets entry and the list that opens beside it, once the shared presets are in. entry: false
    // where the menu has none. The list stays open for K.pick.
    K.look = async function (open) {
      closeMenu(); open();
      var m = panelsAll()[0], e = m ? m.querySelector('.pnb-hm-item[data-act="presets"]') : null, out = { menu: !!m, entry: !!e, rows: [], marks: [], on: [], label: {}, why: {}, name: {} }, x;
      if (e) {
        x = K.read(e, ''); out.title = x.t; out.mark = x.m;
        e.click();
        await until(function () { var s = panelsAll()[1]; return !!s && !s.querySelector('[data-act="presetsLoading"]'); }, 4000);
        await sleep(40);
        Array.prototype.forEach.call(panelsAll()[1] ? panelsAll()[1].querySelectorAll('.pnb-hm-sep, .pnb-hm-head, .pnb-hm-item') : [], function (n) {
          var act = n.getAttribute('data-act');
          out.rows.push(n.classList.contains('pnb-hm-sep') ? '-' : (n.classList.contains('pnb-hm-head') ? 'H:' + n.textContent : act));
          if (!act) { return; }
          x = K.read(n, ''); out.label[act] = x.l; out.why[act] = x.t; out.name[act] = x.a;
          if (x.m) { out.marks.push(act); }
          if (n.getAttribute('aria-checked') === 'true') { out.on.push(act); }
        });
      }
      out.asked = K.asked;
      return out;
    };
    K.pick = function (act) {
      var s = panelsAll()[1], n = s ? s.querySelector('.pnb-hm-item[data-act="' + act + '"]') : null;
      if (!n) { closeMenu(); return false; }
      n.click();
      return true;
    };
    // what a viewer finds in the list, by the view on screen (a flat report's own table, the report's own grouping, its own pivot)
    // and the option that is off: the rows and the entry's tooltip. null: no entry at all
    var P_ = 'H:Pivot preset-pivot-0 preset-pivot-shared-0', G_ = 'H:Grouping preset-group-0 preset-group-shared-0';
    var YOURS = ' presets (yours and the report\'s shared ones)', FLAT = ', the flat table', DEF = ', the report\'s default view';
    var ALL = 'Pivot and grouping' + YOURS + FLAT + DEF;
    K.WANT = {
      flat: { on: [P_ + ' ' + G_, ALL], pivot: [G_, 'Grouping' + YOURS + FLAT + DEF], grouping: [P_, 'Pivot' + YOURS + FLAT + DEF], rest: null },
      group: { on: [P_ + ' ' + G_ + ' - presetsFlat presetsRestore', ALL], pivot: [G_ + ' - presetsFlat presetsRestore', 'Grouping' + YOURS + FLAT + DEF],
               grouping: [P_ + ' - presetsRestore', 'Pivot' + YOURS + DEF], rest: ['presetsRestore', 'The report\'s default view'] },
      pivot: { on: [P_ + ' ' + G_ + ' - presetsFlat presetsRestore', ALL], pivot: [G_ + ' - presetsRestore', 'Grouping' + YOURS + DEF],
               grouping: [P_ + ' - presetsFlat presetsRestore', 'Pivot' + YOURS + FLAT + DEF], rest: ['presetsRestore', 'The report\'s default view'] }
    };
    // a viewer's menu with both options on, with one off and with both off, each on a page that has not asked yet. The server is
    // asked once where its answer can be shown, and never where it cannot. -> {on, pivot, grouping, rest}: as it should be
    K.viewer = async function (at, open) {
      var out = {}, seen = {}, offs = [null, 'pivot', 'grouping', 'rest'], i, k, v, w;
      for (i = 0; i < offs.length; i++) {
        k = offs[i] || 'on'; w = K.WANT[at][k];
        K.as('viewer', offs[i]); K.fresh();
        v = seen[k] = await K.look(open);
        closeMenu();
        out[k] = v.menu && !v.mark && !v.marks.length && (w === null ? !v.entry && v.asked === 0 : v.entry && v.rows.join(' ') === w[0] && v.title === w[1] && v.asked === (k === 'rest' ? 0 : 1));
      }
      (R.info.pre = R.info.pre || {})[at] = Object.keys(seen).map(function (n) { var s = seen[n]; return n + ': ' + (s.entry ? s.rows.join(' ') + ' | ' + s.title : (s.menu ? 'no entry' : 'NO MENU')) + ' | asked ' + s.asked + (s.mark || s.marks.length ? ' | MARKED' : ''); });
      return out;
    };
    return K;
  }

  var S = {
    mflat: async function () {
      var BASE = shownNames();
      R.chk.prevented = rclick(fth('V_NAME'));
      R.chk.opens = !!menu();
      var t = menu() && menu().querySelector('.pnb-hm-title');
      R.chk.titleName = !!t && t.textContent.indexOf('V_NAME') >= 0;
      if (!menu()) return;   // (2026-10-20, stalemut) no menu (mutant j-menu): the checks below need one - red, not a crash
      // (round 2) the counts under the name: the rows the search keeps, from the data
      var names = window.__rowsFixture.map(function (r) { return r.V_NAME; });
      var uniq = {}; names.forEach(function (x) { uniq[x] = 1; });
      // (round 21) no counts line under the title; Column stats is a list beside the item
      var noLine = !menu().querySelector('.pnb-hm-stats') && !menu().getAttribute('aria-describedby');
      sub('stats');
      var inf = infoMap(), stHead = anyHead();
      R.chk.statsLine = noLine && !!subPanel() && inf['With a value'] === '300' && inf['Unique'] === String(Object.keys(uniq).length) && inf['Empty'] === '0'
        && !!stHead && /300 rows the (?:search|filter) keeps/.test(stHead.textContent) && !!inf['Shortest'] && !!inf['Longest'];   // filter: penumbra_tests\filterword (2026-10-19)
      R.info.stats = inf;
      // (round 26) Duplicates: the extra copies (Unique + Duplicates = With a value), the rows sharing a value, the values shared
      var cntN = {}; names.forEach(function (x) { cntN[x] = (cntN[x] || 0) + 1; });
      var dRows = 0, dExtra = 0, dVals = 0; Object.keys(cntN).forEach(function (k) { if (cntN[k] > 1) { dRows += cntN[k]; dExtra += cntN[k] - 1; dVals++; } });
      var dupWant = dExtra ? dExtra.toLocaleString() + ' (' + dRows.toLocaleString() + ' rows share ' + dVals.toLocaleString() + ' values)' : 'none';
      R.chk.statsDup = inf['Duplicates'] === dupWant && dExtra + Object.keys(uniq).length === 300;
      R.info.statsDup = { got: inf['Duplicates'], want: dupWant };
      // (round 4) no value repeats: "all"
      closeMenu();
      rclick(fth('V_ID')); sub('stats');
      var infU = infoMap();
      R.chk.statsAllUnique = infU['Unique'] === 'all' && infU['With a value'] === '300' && infU['Duplicates'] === 'none';
      R.info.statsU = infU;
      closeMenu();
      // (2026-10-20, mutfix) round 21's list: a number column's spread, a date column's span, from the data
      var amts = window.__rowsFixture.map(function (r) { return parseFloat(String(r.V_AMOUNT).replace(/[$,]/g, '')); }).sort(function (x, y) { return x - y; });
      var aSum = 0, aMid = amts.length >> 1; amts.forEach(function (v) { aSum += v; });
      var nf = function (x) { return Number(x).toLocaleString(undefined, { maximumFractionDigits: 2 }); };
      var numWant = { Smallest: nf(amts[0]), Largest: nf(amts[amts.length - 1]), Total: nf(aSum), Average: nf(aSum / amts.length), Median: nf((amts[aMid - 1] + amts[aMid]) / 2) };
      rclick(fth('V_AMOUNT')); sub('stats');
      var infA = infoMap();
      R.chk.statsNum = amts.length === 300 && amts[0] < amts[amts.length - 1] && Object.keys(numWant).every(function (k) { return infA[k] === numWant[k]; });
      R.info.statsNum = { got: infA, want: numWant };
      closeMenu();
      var dk = function (s) { var p = String(s).split('/'); return (+p[2] * 100 + +p[0]) * 100 + +p[1]; };
      var days = window.__rowsFixture.map(function (r) { return r.V_DATE; }).sort(function (x, y) { return dk(x) - dk(y); });
      rclick(fth('V_DATE')); sub('stats');
      var infD = infoMap();
      R.chk.statsDate = dk(days[0]) < dk(days[days.length - 1]) && infD['Earliest'] === days[0] && infD['Latest'] === days[days.length - 1];
      R.info.statsDate = { got: infD, want: [days[0], days[days.length - 1]] };
      closeMenu();
      // the five most common values, each a filter: V_STATUS's top value filters the table to it
      var cntS = {};
      window.__rowsFixture.forEach(function (r) { cntS[r.V_STATUS] = (cntS[r.V_STATUS] || 0) + 1; });
      var bestS = Object.keys(cntS).sort(function (x, y) { return cntS[y] - cntS[x]; })[0];
      rclick(fth('V_STATUS')); sub('stats');
      var top0 = item('stats-top-0'), topLbl = top0 ? top0.querySelector('.pnb-hm-label').textContent : '', topN = top0 && top0.querySelector('.pnb-hm-note') ? top0.querySelector('.pnb-hm-note').textContent : '';
      closeMenu();
      rclick(fth('V_STATUS')); sub('stats');
      var ranTop = !!item('stats-top-0');
      if (ranTop) item('stats-top-0').click();
      await sleep(900);
      var visAfter = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length;
      R.chk.statsTop = !!top0 && topLbl === bestS && topN === String(cntS[bestS]) && ranTop && searchVal().indexOf('V_STATUS') >= 0 && visAfter === cntS[bestS];
      R.info.statsTop = { lbl: topLbl, n: topN, best: bestS, search: searchVal(), vis: visAfter };
      (function (t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); })('');
      await sleep(900);
      rclick(fth('V_NAME'));
      var a = acts();
      // (round 12) the top level: sort, filter, stats; options, move, show, hide, fit, freeze; copy, calc, group; reset
      R.chk.itemsAll = ['sortAsc', 'sortDesc', 'filter', 'width', 'rowHeight', 'options', 'move', 'show', 'hide', 'freeze', 'copyMenu', 'calc', 'groupBy', 'clearPrefs'].every(function (x) { return a.indexOf(x) >= 0 || (x === 'groupBy' && a.indexOf('groupByList') >= 0); })   // (delimgroup) or its list
        && ['copy', 'copyName'].every(function (x) { return a.indexOf(x) < 0; });   // (2026-10-27, copymenu) in the Copy list
      R.info.acts = a;
      closeMenu();
      // a column with empties (H_GROUP: null on every 11th row), counted by main.js
      var gv = window.__rowsFixture.map(function (r) { return r.H_GROUP; });
      var gu = {}, ge = 0;
      gv.forEach(function (x) { if (x === null || x === undefined || String(x).trim() === '') ge++; else gu[String(x).trim()] = 1; });
      var cs = A() && typeof A().colStats === 'function' ? A().colStats('H_GROUP') : null;
      R.chk.statsEmpty = !!cs && ge > 0 && cs.empty === ge && cs.values === 300 - ge && cs.unique === Object.keys(gu).length;
      R.info.statsEmpty = { got: cs, want: { empty: ge, unique: Object.keys(gu).length } };
      // (round 3) a journal column counts what it shows: a toggle its boxes, Notes its rows
      // with notes. The harness has no journal: the two hooks main.js asks are stubbed.
      var P = window.Penumbra, keepF = P.journalFriendlyCol, keepV = P.journalSearchColumnValue;
      var wantOn = 0, wantNotesRows = 0, wantNotes = 0;
      window.__rowsFixture.forEach(function (r, i) { if (i % 3 === 0) wantOn++; if (i % 4 === 0) { wantNotesRows++; wantNotes += 1 + (i % 3); } });
      P.journalFriendlyCol = function (c) { return c === 'V_STATUS' ? 'Done' : (c === 'V_DATE' ? 'Notes' : (keepF ? keepF(c) : null)); };
      P.journalSearchColumnValue = function (m, up) {
        var i = parseInt(String(m.get('V_ID')).slice(3), 10) - 1001;
        if (up === 'V_STATUS') return { kind: 'toggle', on: i % 3 === 0 };
        if (up === 'V_DATE') return { kind: 'notes', count: i % 4 === 0 ? 1 + (i % 3) : 0 };
        return keepV ? keepV(m, up) : null;
      };
      rclick(fth('V_STATUS')); sub('stats');
      var stT = infoMap();
      R.chk.statsToggle = stT['Checked'] === String(wantOn) && stT['Unchecked'] === String(300 - wantOn);
      closeMenu();
      rclick(fth('V_DATE')); sub('stats');
      var stN = infoMap();
      R.chk.statsNotes = stN['Rows with notes'] === String(wantNotesRows) && stN['Notes'] === String(wantNotes) && stN['Without notes'] === String(300 - wantNotesRows);
      R.info.statsJournal = { toggle: stT, notes: stN, want: [wantOn, wantNotesRows, wantNotes] };
      closeMenu();
      // (2026-10-20, jrnhidden) a journal column counts the rows the filter keeps too: all but the Open rows
      // hidden (as statsFiltered hides them below), the toggle's boxes on the rows left, from the data
      var jVis = 0, jOn = 0;
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) {
        var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1];
        if (r && r.V_STATUS !== 'Open') tr.classList.add('search-hidden');
        else if (r) { jVis++; if ((parseInt(String(r.V_ID).slice(3), 10) - 1001) % 3 === 0) jOn++; }
      });
      rclick(fth('V_STATUS')); sub('stats');
      var stJ = infoMap();
      R.chk.statsJournalFiltered = jVis > 0 && jVis < 300 && stJ['Checked'] === String(jOn) && stJ['Unchecked'] === String(jVis - jOn);
      R.info.statsJournalFiltered = { got: stJ, want: [jOn, jVis - jOn] };
      closeMenu();
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr.search-hidden'), function (tr) { tr.classList.remove('search-hidden'); });
      P.journalFriendlyCol = keepF; P.journalSearchColumnValue = keepV;
      // the search: rows it hides do not count (marked as the search marks them)
      var openN = 0;
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) {
        var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1];
        if (r && r.V_STATUS !== 'Open') tr.classList.add('search-hidden'); else if (r) openN++;
      });
      rclick(fth('V_STATUS')); sub('stats');
      var st2 = infoMap();
      R.chk.statsFiltered = openN > 0 && st2['With a value'] === String(openN) && st2['Unique'] === '1' && st2['Empty'] === '0';
      R.info.statsFiltered = { got: st2, open: openN };
      closeMenu();
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr.search-hidden'), function (tr) { tr.classList.remove('search-hidden'); });
      // sort
      await choose(fth('V_NAME'), 'sortAsc');
      R.chk.sortAsc = sorted(colTexts('V_NAME'), 'asc') && !menu();
      rclick(fth('V_NAME'));
      R.chk.sortChecked = !!item('sortAsc') && item('sortAsc').getAttribute('aria-checked') === 'true' && !!item('sortClear')
        && item('sortDesc').getAttribute('aria-checked') === 'false';
      closeMenu();
      await choose(fth('V_NAME'), 'sortDesc');
      R.chk.sortDesc = sorted(colTexts('V_NAME'), 'desc');
      await choose(fth('V_NAME'), 'sortClear');
      R.chk.sortClear = !!A() && A().sortDir('V_NAME') === null && colTexts('V_ID', 1)[0] === 'ID-1001';
      // move right: header, cells, saved, a notice with Undo, no SAVED notice
      // (perf, round 9) the move touches only the moved column's cells: the body's childList
      // mutations, counted (re-appending every cell of every row was ~42 a row here)
      var tbodyEl = document.querySelector('#resultsTable tbody'), rowN = tbodyEl.rows.length;
      var recN = 0, mo = new MutationObserver(function (l) { recN += l.length; });
      mo.observe(tbodyEl, { childList: true, subtree: true });
      await choose(fth('V_NAME'), 'move-right');
      recN += mo.takeRecords().length;
      mo.disconnect();
      R.chk.moveMinimal = recN > 0 && recN <= rowN * 2 + 10;
      R.info.moveRecs = { recs: recN, rows: rowN };
      var o = shownNames();
      R.chk.moveRight = o.join() === ['V_ID', 'V_AMOUNT', 'V_NAME', 'V_DATE', 'V_LINK', 'V_STATUS'].join();
      R.chk.cellsFollow = R.chk.moveRight && rowsOk('V_NAME', 30) && rowsOk('V_AMOUNT', 30);
      var po = prefs().order || [];
      R.chk.saved = po.indexOf('V_NAME') > po.indexOf('V_AMOUNT') && po.indexOf('V_AMOUNT') >= 0;
      R.chk.toastUndo = /Moved/.test(lastToast()) && /pnb-hm-undo/.test(lastToast());
      R.chk.noSavedToast = R.chk.moveRight && document.body.textContent.indexOf('Column layout saved as a local preference') < 0;
      var early = lastToast().indexOf('Ctrl+,') < 0;
      R.info.afterRight = o;
      var ub = document.querySelectorAll('.zz-toast .pnb-hm-undo');
      if (ub.length) ub[ub.length - 1].click();
      await sleep(450);
      R.chk.undo = R.chk.moveRight && ub.length > 0 && shownNames().join() === BASE.join();
      rclick(fth('V_ID')); sub('move');
      R.chk.edgeDisabled = !!item('move-left') && item('move-left').getAttribute('aria-disabled') === 'true' && item('move-start').getAttribute('aria-disabled') === 'true'
        && item('move-right').getAttribute('aria-disabled') !== 'true';
      closeMenu();
      await choose(fth('V_DATE'), 'move-start');
      R.chk.moveStart = shownNames()[0] === 'V_DATE';
      early = early && lastToast().indexOf('Ctrl+,') < 0;
      await choose(fth('V_DATE'), 'move-end');
      var sn = shownNames();
      R.chk.moveEnd = sn[sn.length - 1] === 'V_DATE';
      R.chk.tipNotEarly = early && R.chk.toastUndo && R.chk.moveStart && window.__toasts.length >= 3;
      R.chk.tipThird = lastToast().indexOf('Ctrl+,') >= 0 && /pnb-hm-settings/.test(lastToast()) && /pnb-hm-undo/.test(lastToast());
      try { R.chk.tipStored = localStorage.getItem('penumbra_colmenu_tip') === '1'; } catch (e) { R.chk.tipStored = false; }
      await choose(fth('V_ID'), 'move-right');
      R.chk.tipOnce = /Moved/.test(lastToast()) && lastToast().indexOf('Ctrl+,') < 0;
      var sb = document.querySelectorAll('.zz-toast .pnb-hm-settings');
      if (sb.length) sb[sb.length - 1].click();
      await sleep(500);
      R.chk.tipOpens = document.getElementById('settingsPanel').classList.contains('is-open');
      R.info.toasts = window.__toasts.slice(-4);
      // hide (the Settings panel stays open: its list is rebuilt from the table)
      await choose(fth('V_LINK'), 'hide');
      R.chk.hide = fth('V_LINK').style.display === 'none' && shownNames().indexOf('V_LINK') < 0;
      R.chk.hideSaved = (prefs().visible || ['V_LINK']).indexOf('V_LINK') < 0 && (prefs().visible || []).indexOf('V_ID') >= 0;
      // left steps over a hidden column: V_LINK sits hidden just left of V_STATUS
      var before = shownNames(), i = before.indexOf('V_STATUS');
      await choose(fth('V_STATUS'), 'move-left');
      var after = shownNames(), want = before.slice();
      want.splice(i, 1); want.splice(i - 1, 0, 'V_STATUS');
      R.chk.skipHidden = after.join() === want.join();
      R.info.skip = { before: before, after: after, all: allNames() };
      // show a hidden column here (right of the column the menu is for)
      closeMenu();
      rclick(fth('V_ID'));
      sub('show');
      await sleep(200);
      var labels = subLabels();
      R.chk.showList = labels.indexOf('V_LINK') >= 0 && labels.indexOf('H_NUM') >= 0 && labels.indexOf('Back') < 0 && labels.indexOf('V_NAME') < 0;
      var hn = allItems().filter(function (e) { return e.textContent.trim() === 'H_NUM'; })[0] || null;
      if (hn) hn.click();
      await sleep(500);
      var s2 = shownNames();
      R.chk.showHere = s2.indexOf('H_NUM') === s2.indexOf('V_ID') + 1 && s2.indexOf('H_NUM') > 0;
      R.chk.showFilled = rowsOk('H_NUM', 20);
      // (round 4) Swap...: the other shown columns; the one picked and this one trade places
      var sb0 = shownNames(), si = sb0.indexOf('V_ID'), sj = sb0.indexOf('V_DATE');
      rclick(fth('V_ID'));
      sub('move'); if (item('move-swap')) item('move-swap').click();
      await sleep(150);
      var swHead = anyHead();
      var swLabels = subLabels();
      R.chk.swapList = !!swHead && swHead.textContent === 'Swap places with' && swLabels.indexOf('Back') < 0
        && swLabels.join() === sb0.filter(function (n) { return n !== 'V_ID'; }).join();
      var swItem = allItems().filter(function (e) { return e.textContent.trim() === 'V_DATE'; })[0] || null;
      if (swItem) swItem.click();
      await sleep(500);
      var want = sb0.slice(); want[si] = 'V_DATE'; want[sj] = 'V_ID';
      R.chk.swapDone = si >= 0 && sj >= 0 && shownNames().join() === want.join() && /Swapped/.test(lastToast()) && rowsOk('V_ID', 20) && rowsOk('V_DATE', 20);
      R.info.swap = { before: sb0, after: shownNames(), labels: swLabels };
      // (perf, round 9) several columns moved at once - the first five shown, reversed:
      // each lands before a cell that itself moves, so the moves' order matters
      if (A()) {
        var lr = A().layout(), vis5 = lr.cols.filter(function (c) { return c.visible; }).slice(0, 5).map(function (c) { return c.colName; });
        var rest = lr.cols.filter(function (c) { return vis5.indexOf(c.colName) < 0; });
        var rev = vis5.slice().reverse().map(function (n) { return lr.cols.filter(function (c) { return c.colName === n; })[0]; });
        lr.cols = rev.concat(rest);
        A().applyLayout(lr);
        await sleep(300);
        R.chk.multiMove = shownNames().slice(0, 5).join() === vis5.slice().reverse().join() && vis5.every(function (n) { return rowsOk(n, 30); });
        R.info.multi = { want: vis5.slice().reverse(), got: shownNames().slice(0, 5) };
      }
      // the last column shown cannot be hidden
      if (A()) {
        var l = A().layout();
        l.cols.forEach(function (c) { c.visible = c.colName === 'V_ID'; });
        A().applyLayout(l);
        await sleep(300);
      }
      rclick(fth('V_ID'));
      R.chk.lastNotHidable = !!item('hide') && item('hide').getAttribute('aria-disabled') === 'true';
      closeMenu();
    },
    mkbd: async function () {
      var th = fth('V_NAME');
      if (!th.hasAttribute('tabindex')) th.setAttribute('tabindex', '0');
      th.focus();
      rclick(th, true);
      var m = menu(), r = th.getBoundingClientRect(), mr = m ? m.getBoundingClientRect() : null;
      R.chk.opensBelow = !!mr && Math.abs(mr.top - r.bottom) <= 2 && Math.abs(mr.left - r.left) <= 2;
      R.info.rect = { th: [r.left, r.bottom], m: mr && [mr.left, mr.top] };
      R.chk.focusFirst = !!m && document.activeElement === m.querySelector('.pnb-hm-item') && document.activeElement.getAttribute('data-act') === 'sortAsc';
      function key(k) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      key('ArrowDown');
      R.chk.arrowMoves = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'sortDesc';
      key('Enter');
      await sleep(450);
      R.chk.enterRuns = !menu() && !!A() && A().sortDir('V_NAME') === 'desc';
      R.chk.focusBack = R.chk.enterRuns && document.activeElement === fth('V_NAME');
      rclick(fth('V_NAME'), true);
      var had = !!menu();
      key('Escape');
      R.chk.escCloses = had && !menu();
      R.chk.escFocusBack = had && document.activeElement === fth('V_NAME');
      rclick(fth('V_NAME'));
      had = !!menu();
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      R.chk.outsideCloses = had && !menu();
    },
    mopts: async function () {
      // the Settings panel open, its list built: the popover's own Freeze reads that list,
      // so only with it does a header-opened popover have a Freeze to leave out
      document.getElementById('settingsPanel').classList.add('is-open'); window.Penumbra.refreshSettingsColumns();
      await sleep(200);
      var th = fth('V_AMOUNT');
      await choose(th, 'options');
      var pop = document.querySelector('.sp-sumtype-menu.pnb-colopt');
      R.chk.optsPopover = !!pop && !!pop.querySelector('[data-sec="format"]') && !!pop.querySelector('[data-sec="summary"]');
      R.chk.optsTitle = !!pop && pop.textContent.indexOf('V_AMOUNT') >= 0;
      R.chk.optsNoFreeze = !!pop && !pop.querySelector('[data-sec="freeze"]');
      R.chk.optsOpener = th.classList.contains('is-open') && !th.hasAttribute('aria-expanded');
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      await sleep(100);
      R.chk.optsCloses = R.chk.optsPopover && !document.querySelector('.sp-sumtype-menu.pnb-colopt') && !th.classList.contains('is-open') && !th.classList.contains('pnb-hm-opener');
      // (round 5) the popover's Back: the column menu again, for the same column
      await choose(th, 'options');
      var bkb = document.querySelector('.sp-sumtype-menu.pnb-colopt [data-co="back"]');
      if (bkb) bkb.click();
      await sleep(200);
      var bt = menu() && menu().querySelector('.pnb-hm-name');
      R.chk.optsBack = !!bkb && !document.querySelector('.sp-sumtype-menu.pnb-colopt') && !!bt && bt.textContent === 'V_AMOUNT' && !th.classList.contains('is-open');
      closeMenu();
      // freeze: '#' is the first column shown, V_ID the second, V_NAME the third
      rclick(fth('V_NAME'));
      R.chk.freezeItem = !!item('freeze') && /up to this column/.test(item('freeze').textContent);
      if (item('freeze')) item('freeze').click();
      await sleep(400);
      R.chk.freezes = !!A() && A().frozen() === 3 && prefs().frozen === 3;
      rclick(fth('V_ID'));
      R.chk.unfreezeItem = !!item('unfreeze') && !item('freeze');
      if (item('unfreeze')) item('unfreeze').click();
      await sleep(400);
      R.chk.unfreezes = !!A() && A().frozen() === 0;
      rclick(fth('V_STATUS'));
      R.chk.noFreezePast5 = !!menu() && !item('freeze') && !item('unfreeze');
      closeMenu();
      // widths: fit one column to its contents; every width back
      var H = window.Penumbra.colWidthsHost, W = window.Penumbra.colWidths;
      H.setUser('V_AMOUNT', 330); W.apply();
      await sleep(300);
      var w0 = fth('V_AMOUNT').getBoundingClientRect().width;
      rclick(fth('V_AMOUNT'));
      var fitIt = !!reach('fit');   // (round 33) in Column widths, with its resets
      R.chk.fitItem = fitIt && !!item('resetWidths');
      closeMenu(); rclick(fth('V_AMOUNT'));
      if (reach('fit')) item('fit').click();
      await sleep(400);
      var w1 = fth('V_AMOUNT').getBoundingClientRect().width;
      R.chk.fits = w0 >= 320 && w1 < w0 - 40 && H.widthFor('V_AMOUNT') !== 330;
      R.info.widths = [w0, w1];
      // (round 19) the fit's notice offers Undo: the width set before comes back
      R.chk.fitUndo = /fitted to its content/.test(lastToast()) && /pnb-colw-undo/.test(lastToast());
      var fub = document.querySelectorAll('.zz-toast .pnb-colw-undo');
      if (fub.length) fub[fub.length - 1].click();
      await sleep(300);
      R.chk.fitUndone = fub.length > 0 && H.widthFor('V_AMOUNT') === 330;
      // Fit all column widths: every shown column gets a width of its own, Undo takes them back
      var shownN = shownNames().length, before = H.userDiff().slice();
      var ranAll = await choose(fth('V_NAME'), 'fitAll');
      await sleep(400);
      var diffAll = H.userDiff();
      R.chk.fitAll = ranAll && diffAll.length >= Math.min(shownN, 4) && diffAll.length > before.length && /column widths fitted to content/.test(lastToast()) && /pnb-colw-undo/.test(lastToast());
      R.info.fitAll = { shown: shownN, before: before, after: diffAll };
      fub = document.querySelectorAll('.zz-toast .pnb-colw-undo');
      if (fub.length) fub[fub.length - 1].click();
      await sleep(300);
      R.chk.fitAllUndo = ranAll && H.userDiff().slice().sort().join() === before.slice().sort().join();
      // (round 33) Fit to page: every shown column a SHARE of the page ("n%"), the table no wider than
      // its box (no sideways scroll), the notice offers Undo, which puts the widths back
      var wrapB = fth('V_NAME').closest('#results-wrapper');
      var ranPage = await choose(fth('V_NAME'), 'fitPage');
      await sleep(500);
      var uPage = H.state().user, shares = Object.keys(uPage).filter(function (k) { return /%$/.test(String(uPage[k])); });
      R.chk.fitPage = ranPage && shares.length >= Math.min(shownN, 4) && !!wrapB && wrapB.scrollWidth <= wrapB.clientWidth + 1
        && /fitted to the page/.test(lastToast()) && /pnb-colw-undo/.test(lastToast());
      R.info = Object.assign({ fitPage: { ran: ranPage, shares: shares.length, shown: shownN, scroll: wrapB && wrapB.scrollWidth, client: wrapB && wrapB.clientWidth,
        sample: shares.slice(0, 3).map(function (k) { return k + '=' + uPage[k]; }), toast: String(lastToast()).slice(0, 90) } }, R.info);
      fub = document.querySelectorAll('.zz-toast .pnb-colw-undo');
      if (fub.length) fub[fub.length - 1].click();
      await sleep(300);
      R.chk.fitPageUndo = ranPage && H.userDiff().slice().sort().join() === before.slice().sort().join();
      H.setUser('V_NAME', 300); H.setUser('V_DATE', 280); W.apply();
      await sleep(300);
      rclick(fth('V_NAME'));
      sub('width');
      R.chk.resetItem = !!item('resetWidths') && item('resetWidths').getAttribute('aria-disabled') !== 'true';
      if (item('resetWidths')) item('resetWidths').click();
      await sleep(400);
      R.chk.resets = H.userDiff().length === 0 && /widths reset/.test(lastToast());
      // (round 33) a clean slate either way (on a build without the list the reset never ran)
      closeMenu(); H.clearUser(); W.apply();
      await sleep(200);
      // (round 2) Fit MEASURES: a long value shows on ONE line, in full - with rows that
      // grow (the harness's body.disable-auto-expand: the value wraps) and with rows that
      // do not (the base max-width cuts it off)
      async function longFit(mode) {
        document.body.classList.toggle('disable-auto-expand', mode === 'grow');
        H.setUser('V_NAME', null); W.apply();
        await sleep(200);
        var tr = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (x) { return x.offsetParent; })[mode === 'grow' ? 0 : 1];
        var ni = Array.prototype.slice.call(document.querySelectorAll('#resultsTable thead th')).findIndex(function (h) { return h.dataset.colname === 'V_NAME'; });
        var cell = tr && tr.children[ni];
        if (!cell) return { ok: false };
        cell.textContent = new Array(4).join('Long value that runs on and on ');
        await sleep(150);
        var before = { lines: lines(cell), cut: cell.scrollWidth > cell.clientWidth + 1, w: fth('V_NAME').getBoundingClientRect().width };
        rclick(fth('V_NAME'));
        if (reach('fit')) item('fit').click();
        await sleep(500);
        var after = { lines: lines(cell), cut: cell.scrollWidth > cell.clientWidth + 1, w: fth('V_NAME').getBoundingClientRect().width };
        // (round 3) under the cap: rows that grow lay the value out on one line already and
        // the table hands the column spare room - Fit narrows it to the value; rows that do
        // not cut the value off - Fit widens the column until it shows in full
        var ok = mode === 'grow' ? (after.lines === 1 && !after.cut && after.w < before.w - 20)
                                 : (before.cut && after.lines === 1 && !after.cut && after.w > before.w);
        return { ok: ok, before: before, after: after };
      }
      var g1 = await longFit('grow'), c1 = await longFit('cut');
      // (round 3) a value far wider than the view: Fit stops at 60% of the table's visible
      // width (400..1200px), not at the 2000px drag limit
      var capTr = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (x) { return x.offsetParent; })[2];
      var capNi = Array.prototype.slice.call(document.querySelectorAll('#resultsTable thead th')).findIndex(function (h) { return h.dataset.colname === 'V_NAME'; });
      if (capTr && capTr.children[capNi]) capTr.children[capNi].textContent = new Array(31).join('Long value that runs on and on ');
      await sleep(150);
      rclick(fth('V_NAME'));
      if (reach('fit')) item('fit').click();
      await sleep(500);
      var box = fth('V_NAME').closest('#results-wrapper');
      var cap = Math.max(400, Math.min(1200, Math.round((box ? box.clientWidth : window.innerWidth) * 0.6)));
      var capW = fth('V_NAME').getBoundingClientRect().width;
      R.chk.fitCapped = !!box && Math.abs(capW - cap) <= 4;
      R.info.fitCap = { cap: cap, w: capW, box: box && box.clientWidth };
      R.chk.fitsLong = g1.ok;
      R.chk.fitsLongCut = c1.ok;
      R.info.fitLong = { grow: g1, cut: c1 };
    },
    mcalc: async function () {
      await choose(fth('V_NAME'), 'calc-right');
      var dlg = document.getElementById('pnbCalcOverlay');
      R.chk.dialog = !!dlg;
      var fx = document.getElementById('pnbCalcFormula');
      R.chk.seeded = !!fx && fx.value === '{V_NAME}';
      async function add(name, formula) {
        document.getElementById('pnbCalcName').value = name;
        document.getElementById('pnbCalcFormula').value = formula;
        var f = document.getElementById('pnbCalcFmt');
        if (f && f.querySelector('option[value="text"]')) f.value = 'text';
        ['input', 'change'].forEach(function (ty) { document.getElementById('pnbCalcFormula').dispatchEvent(new Event(ty, { bubbles: true })); });
        document.getElementById('pnbCalcGo').click();
        await until(function () { return !!fth(name); }, 20000);
        await sleep(1200);
      }
      if (dlg) await add('NM2', '{V_NAME} & "!"');
      var s = shownNames();
      R.chk.placedRight = s.indexOf('NM2') === s.indexOf('V_NAME') + 1 && s.indexOf('V_NAME') >= 0;
      var po = prefs().order || [];
      R.chk.placeSaved = po.indexOf('NM2') === po.indexOf('V_NAME') + 1 && po.indexOf('NM2') > 0;
      R.info.order = s;
      // (round 21) a calculated column of the viewer's own offers Remove; a plain column does not
      // (2026-10-19, calcadj round 3: the items sit in the Calculated column list - reached through it)
      rclick(fth('V_NAME'));
      var plainHas = !!reach('calcRemove');
      closeMenu();
      rclick(fth('NM2'));
      R.chk.calcRemoveItem = !!fth('NM2') && !!reach('calcRemove') && !plainHas;
      closeMenu();
      var ranRm = await choose(fth('NM2'), 'calcRemove');
      await until(function () { return !fth('NM2'); }, 15000);
      await sleep(400);
      R.chk.calcRemoved = ranRm && !fth('NM2') && !window.PenumbraCalc.active().some(function (d) { return d.name === 'NM2'; }) && /Removed the calculated column/.test(lastToast());
      await choose(fth('V_DATE'), 'calc-start');
      if (document.getElementById('pnbCalcOverlay')) await add('D2', '{V_DATE}');
      R.chk.calcStart = shownNames()[0] === 'D2';
      R.info.order2 = shownNames();
    },
    mgroupby: async function () {
      // (2026-10-19, grpunique) a column whose every row differs (V_ID) asks first; No = no grouping
      var asked = [];
      window.confirm = function (m) { asked.push(String(m)); return false; };
      await choose(fth('V_ID'), 'groupBy');
      await sleep(400);
      R.chk.uniqueAsks = asked.length === 1 && /different V_ID/.test(asked[0]) && !document.body.classList.contains('group-mode-active');
      R.info.asked = asked.slice();
      window.confirm = function (m) { asked.push(String(m)); return true; };
      asked.length = 0;
      rclick(fth('V_STATUS'));
      R.chk.groupItem = !!item('groupBy') && /Group by this column/.test(item('groupBy').textContent);
      if (item('groupBy')) item('groupBy').click();
      await until(function () { return document.body.classList.contains('group-mode-active') && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 15000);
      await sleep(400);
      R.chk.grouped = !!A() && A().groupingColumn() === 'V_STATUS' && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length === 3;
      // ...and a column with repeats is grouped without a question
      R.chk.uniqueQuiet = asked.length === 0;
      // (round 8, calcadj closing sweep) a pick the dialog cannot select (nothing to select: the picker shows
      // its placeholder) must not leave its question behind for the next preset-style grouping (no pointer: no question)
      var alerts = 0; window.alert = function () { alerts++; };
      asked.length = 0;
      window.Penumbra.groupByColumn('');
      await sleep(300);
      $('#groupingColumnSelector .pcs-selected').attr('data-value', 'V_ID');
      $('#confirmGroupingBtn').trigger('click');
      await sleep(800);
      R.chk.stalePickQuiet = alerts === 1 && asked.length === 0;
      R.info.stale = { alerts: alerts, asked: asked.slice(), gcol: A() && A().groupingColumn() };
    },
    gmenu: async function () {
      R.chk.opens = rclick(gth('V_NAME')) && !!menu();
      R.chk.noFreeze = !!menu() && !item('freeze') && !item('unfreeze');
      closeMenu();
      // (round 8) a cell of a group's table: its column's menu, its value first
      var gtd = (function () { var t = gth('V_STATUS'), tb = t && t.closest('table'), k = t ? Array.prototype.indexOf.call(t.parentNode.children, t) : -1, tr = tb && tb.querySelector('tbody tr'); return tr ? tr.children[k] : null; })();
      R.chk.cellGroup = !!gtd && rclick(gtd) && acts()[0] === 'filterMenu' && !!reach('cellFilter') && item('cellFilter').textContent.indexOf('"' + gtd.textContent.trim() + '"') >= 0;
      closeMenu();
      rclick(gth('V_NAME'));
      var _gbI = item('groupBy') || item('groupByList');   // (2026-10-26, delimgroup) or its list, on a column with buckets
      R.chk.groupItems = !!_gbI && /instead/.test(_gbI.textContent) && !!item('ungroup');
      closeMenu();
      function gtables() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer table')).filter(function (t) { return t.querySelector('thead th[data-colname]') && t.querySelector('tbody tr'); }); }
      function tNames(t) { return Array.prototype.filter.call(t.querySelectorAll('thead th[data-colname]'), function (h) { return h.style.display !== 'none' && h.getAttribute('data-column') !== '#'; }).map(function (h) { return h.getAttribute('data-colname'); }); }
      await choose(gth('V_NAME'), 'sortAsc');
      var ts = gtables();
      R.chk.sortsGroups = ts.length > 2 && ts.every(function (t) {
        var i = Array.prototype.slice.call(t.querySelectorAll('thead th')).findIndex(function (h) { return h.getAttribute('data-colname') === 'V_NAME'; });
        var v = Array.prototype.map.call(t.querySelectorAll('tbody tr'), function (tr) { return tr.children[i] ? tr.children[i].textContent.trim() : ''; });
        return i >= 0 && v.every(function (x, j) { return j === 0 || v[j - 1].localeCompare(x) <= 0; });
      });
      // (round 2) Fit in the grouped view measures every group's table: the long value
      // sits in the SECOND group, the menu is opened on the FIRST group's heading
      var t2 = gtables()[1], gi = t2 ? Array.prototype.slice.call(t2.querySelectorAll('thead th')).findIndex(function (h) { return h.getAttribute('data-colname') === 'V_NAME'; }) : -1;
      var gcell = (t2 && gi >= 0) ? t2.querySelector('tbody tr').children[gi] : null;
      if (gcell) gcell.textContent = new Array(4).join('Long value that runs on and on ');
      await sleep(100);
      var gl = gcell ? lines(gcell) : 0, gcut = !!gcell && (gl > 1 || gcell.scrollWidth > gcell.clientWidth + 1);
      rclick(gth('V_NAME'));
      if (reach('fit')) item('fit').click();
      await sleep(600);
      R.chk.fitGroup = gcut && !!gcell && lines(gcell) === 1 && gcell.scrollWidth <= gcell.clientWidth + 1;
      R.info.fitGroup = { linesBefore: gl, linesAfter: gcell && lines(gcell), sw: gcell && gcell.scrollWidth, cw: gcell && gcell.clientWidth };
      var groups = document.querySelectorAll('#groupedResultsContainer .group-wrapper').length;
      await choose(gth('V_NAME'), 'move-right');
      ts = gtables();
      R.chk.moveAll = ts.length > 2 && ts.every(function (t) { var n = tNames(t); return n.indexOf('V_NAME') === n.indexOf('V_AMOUNT') + 1; })
        && shownNames().indexOf('V_NAME') === shownNames().indexOf('V_AMOUNT') + 1;
      R.chk.groupsKept = R.chk.moveAll && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length === groups && groups > 2;
      R.info.g = { groups: groups, first: ts[0] && tNames(ts[0]) };
      await choose(gth('V_LINK'), 'hide');
      ts = gtables();
      R.chk.hideAll = ts.length > 2 && ts.every(function (t) { return tNames(t).indexOf('V_LINK') < 0; });
      await choose(gth('V_STATUS'), 'groupBy');
      await until(function () { return !!A() && A().groupingColumn() === 'V_STATUS' && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length === 3; }, 15000);
      R.chk.regroup = !!A() && A().groupingColumn() === 'V_STATUS';
      rclick(gth('V_NAME'));
      R.info.ugActs = acts();
      closeMenu();
      var ugOk = await choose(gth('V_NAME'), 'ungroup');
      await until(function () { return !document.body.classList.contains('group-mode-active'); }, 15000);
      R.chk.ungroup = !document.body.classList.contains('group-mode-active') && !!A() && A().groupingColumn() === '';
      R.info.ug = { ok: ugOk, gm: document.body.classList.contains('group-mode-active'), gc: A() && A().groupingColumn(), errs: window.__errors.slice(-3) };
    },
    mrestr: async function () {
      // (2026-12-04, orgsplit) Column Organization closed = no move / hide / show / column options. Freeze stays (the
      // frozen count, like a width, is every viewer's own) and so does Calculated column (its own View Option, on by
      // default); Calculated Columns off takes that one away.
      window.penumbra_vars.isAdmin = false;
      window._penumbraHideColumns = true;
      rclick(fth('V_NAME'));
      var a = acts();
      R.chk.sortOnly = a.indexOf('sortAsc') >= 0 && a.indexOf('sortDesc') >= 0;
      R.chk.noLayout = !!menu() && !a.some(function (x) { return /^move-/.test(x) || ['hide', 'show', 'move'].indexOf(x) >= 0; });
      R.chk.freezeCalcStay = !!menu() && a.indexOf('freeze') >= 0 && a.indexOf('calc') >= 0;
      // (2026-12-04, optsplit) ...and Column options... stays: the column options are their own View Option (Column Options)
      R.chk.optsStay = !!menu() && a.indexOf('options') >= 0;
      R.info.acts = a;
      closeMenu();
      window._penumbraHideCalcColumns = true;
      rclick(fth('V_NAME'));
      var b = acts();
      R.chk.calcOff = !!menu() && b.indexOf('freeze') >= 0 && !b.some(function (x) { return x === 'calc' || /^calc-/.test(x); });
      R.info.actsCalcOff = b;
      closeMenu();
      window._penumbraHideCalcColumns = false;
      // (2026-12-04, optsplit) Column Options closed: Column options... goes, Freeze and Calculated column stay; closed alone
      // (Column Organization open), the layout items come back and Column options... stays out
      window._penumbraHideColOptions = true;
      rclick(fth('V_NAME'));
      var c = acts();
      R.chk.optsOff = !!menu() && c.indexOf('options') < 0 && c.indexOf('freeze') >= 0 && c.indexOf('calc') >= 0;
      R.info.actsOptsOff = c;
      closeMenu();
      window._penumbraHideColumns = false;
      rclick(fth('V_NAME'));
      var d = acts();
      R.chk.optsOffAlone = !!menu() && d.indexOf('options') < 0 && d.indexOf('hide') >= 0 && d.indexOf('move') >= 0;
      R.info.actsOptsOffAlone = d;
      closeMenu();
      window._penumbraHideColOptions = false;
    },
    mcopy: async function () {
      function distinctOf(name) {
        var seen = [], set = {};
        Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) {
          if (tr.classList.contains('search-hidden')) return;
          var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1];
          if (r && !set[r[name]]) { set[r[name]] = 1; seen.push(r[name]); }
        });
        return seen;
      }
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      rclick(fth('V_STATUS'));
      // (2026-10-27, copymenu) Copy distinct values is the Copy list's Distinct values
      R.chk.copyItem = !!item('copyMenu') && item('copyMenu').querySelector('.pnb-hm-label').textContent === 'Copy' && !!reach('copy') && item('copy').querySelector('.pnb-hm-label').textContent === 'Distinct column values';   // (cpsplit) the user's name
      if (item('copy')) item('copy').click();
      await sleep(150);
      var head = anyHead();
      R.chk.copySubmenu = !!head && head.textContent === 'Delimited by' && subActs().indexOf('back') < 0
        && ['copy-space', 'copy-comma', 'copy-semicolon', 'copy-tab', 'copy-newline', 'copy-other'].every(function (a) { return subActs().indexOf(a) >= 0; });
      var kept = $('#copyColumnSelector').val();
      if (item('copy-comma')) item('copy-comma').click();
      await sleep(600);
      R.chk.copyComma = lastClip() === distinctOf('V_STATUS').join(',');
      // a newline cannot sit in the dialog's text box: the menu hands it over
      async function quick(act) { rclick(fth('V_STATUS')); reach(act); await sleep(100); if (item(act)) item(act).click(); await sleep(600); return lastClip(); }   // (2026-10-27, copymenu) through the Copy list
      R.chk.copyNewline = (await quick('copy-newline')) === distinctOf('V_STATUS').join('\n');
      R.chk.copyTab = (await quick('copy-tab')) === distinctOf('V_STATUS').join('\t');
      // only the rows the search keeps
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) {
        var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1];
        if (r && r.V_STATUS !== 'Open') tr.classList.add('search-hidden');
      });
      R.chk.copyFiltered = (await quick('copy-semicolon')) === 'Open';
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr.search-hidden'), function (tr) { tr.classList.remove('search-hidden'); });
      // the quick copies leave the dialog's last settings alone: it opens as before
      $('#copyActionsBtn').trigger('click');
      await sleep(400);
      R.chk.copyKeeps = R.chk.copyComma && $('#copyColumnSelector').val() === (kept || '') && $('#copyDelimiterInput').val() === ';';
      R.info.keeps = { sel: $('#copyColumnSelector').val(), kept: kept, delim: $('#copyDelimiterInput').val() };
      $('#copyActionsLightbox').hide();
      // Other...: the dialog on Single Column (Distinct), this column chosen, the box focused
      rclick(fth('V_NAME'));
      reach('copy-other');   // (2026-10-27, copymenu) through the Copy list
      await sleep(100);
      if (item('copy-other')) item('copy-other').click();
      await sleep(500);
      R.chk.copyOther = $('#copyActionsLightbox').is(':visible') && $('input[name="copyFormat"][value="single_col"]').is(':checked')
        && $('#copyColumnSelector').val() === 'V_NAME' && document.activeElement === document.getElementById('copyDelimiterInput');
      R.info.other = { vis: $('#copyActionsLightbox').is(':visible'), sel: $('#copyColumnSelector').val(), act: document.activeElement && document.activeElement.id, clips: window.__clip.slice(-3) };
    },
    mjournal: async function () {
      // (round 6) the REAL journal painter (the harness has no journal: its key, state and
      // toggle are handed to it, as a state landing would) - a toggle and Notes
      var J = '__JOURNAL_TOGGLE__k1', N = '__JOURNAL_NOTES', P = window.Penumbra;
      if (typeof P.journalPaintFor !== 'function') { R.info.jrn = 'no journalPaintFor'; return; }
      window._penumbraJournalKeyColumns = ['V_ID'];
      window._penumbraToggleState = { k1: {} };
      window._penumbraRowNoteCounts = {};
      var TOG = [{ key: 'k1', label: 'Done' }];
      function paint() { P.journalPaintFor(TOG, true); }
      function heads() { return Array.prototype.map.call(document.querySelectorAll('#tableHeader > th'), function (t) { return t.getAttribute('data-column'); }); }
      function aligned(n) {
        var h = heads().join();
        return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody tr'), 0, n).every(function (tr) {
          return Array.prototype.map.call(tr.children, function (c) { return c.getAttribute('data-column'); }).join() === h;
        });
      }
      paint();
      await sleep(200);
      var h0 = heads();
      R.chk.jrnPainted = h0[1] === J && h0[2] === N && aligned(20);
      // (round 8, calcadj closing sweep) a journal column has no "Group by this column": the grouping picker leaves those out
      var nth = fth(N);
      R.chk.jrnNoGroup = !!nth && rclick(nth) && !!menu() && !item('groupBy') && acts().indexOf('sortAsc') >= 0;
      R.info.jrnNoGroupActs = acts();
      closeMenu();
      // (round 20) a Notes cell (not its button) opens the Notes column's menu, and every
      // cell of a row with a notes button offers the row's notes
      var ntd = document.querySelector('#resultsTable tbody tr td.journal-notes-col'), nbtn = ntd && ntd.querySelector('button.journal-notes-btn');
      var noteClicks = 0;
      // (the harness has no journal key: its buttons are disabled; this row's is enabled for the test)
      if (nbtn) { nbtn.disabled = false; nbtn.addEventListener('click', function (e) { noteClicks++; e.stopImmediatePropagation(); e.preventDefault(); }, true); }
      R.chk.jrnNotesCell = !!ntd && !!nbtn && rclick(ntd) && !!menu() && acts().indexOf('sortAsc') >= 0 && acts().indexOf('addNote') >= 0 && acts().indexOf('cellCopy') < 0;
      R.info.jrnCellActs = acts();
      closeMenu();
      var dtd = ntd ? ntd.parentNode.querySelector('td[data-column="1"]') : null;
      rclick(dtd);
      var hasAdd = !!item('addNote') && /Add a note to this row/.test(item('addNote').textContent);
      closeMenu();
      var ranNote = dtd ? await choose(dtd, 'addNote') : false;
      R.chk.jrnAddNote = hasAdd && ranNote && noteClicks === 1;
      // (2026-10-27, notescroll) from a cell far to the right, the Notes column scrolled out of the table's box sideways:
      // the button is back in the box when it is clicked (the card hides while its button is out of the box)
      var wrapN = ntd ? ntd.closest('#results-wrapper') : null, outBefore = false, inBox = null, ranFar = false;
      if (wrapN && nbtn) {
        var _w0 = wrapN.style.width, _o0 = wrapN.style.overflowX;
        wrapN.style.width = '320px'; wrapN.style.overflowX = 'auto';
        wrapN.scrollLeft = wrapN.scrollWidth;
        var vis = function () { var r = nbtn.getBoundingClientRect(), v = wrapN.getBoundingClientRect(); return r.right > v.left && r.left < v.right; };
        outBefore = !vis();
        var spy = function (e) { if (e.target === nbtn) inBox = vis(); };   // (the document's capture phase: before the button's own stopper)
        document.addEventListener('click', spy, true);
        ranFar = await choose(ntd.parentNode.lastElementChild, 'addNote');
        document.removeEventListener('click', spy, true);
        wrapN.style.width = _w0; wrapN.style.overflowX = _o0; wrapN.scrollLeft = 0;
      }
      R.chk.jrnAddNoteScrolled = outBefore && ranFar && inBox === true;
      R.info.jrnAddNoteScrolled = { wrap: !!wrapN, outBefore: outBefore, ranFar: ranFar, inBox: inBox };
      // (round 21) inside the button itself (its count): the Notes column's menu, with the row's notes
      var inBtn = nbtn && (nbtn.querySelector('.journal-notes-count') || nbtn.querySelector('svg'));
      R.chk.jrnInNote = !!inBtn && rclick(inBtn) && !!menu() && acts().indexOf('addNote') >= 0 && acts().indexOf('sortAsc') >= 0;
      closeMenu();
      R.info.jrnNote = { dtd: !!dtd, hasAdd: hasAdd, ranNote: ranNote, clicks: noteClicks, btnInDoc: !!nbtn && document.contains(nbtn), errs: (window.__errors || []).slice(-2) };
      // moved to the end, it stays there through a repaint
      await choose(fth(J), 'move-end');
      paint();
      await sleep(150);
      var h1 = heads();
      R.chk.jrnMoves = h1[h1.length - 1] === J && aligned(20);
      // ...and with no saved layout to go by (an unsaved query): the heading in the row stays
      try { var _cp = JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}'); var _kept = _cp.lrfix; if (_cp.lrfix) { delete _cp.lrfix.order; } localStorage.setItem('penumbra_column_prefs', JSON.stringify(_cp)); } catch (e) { }
      paint();
      await sleep(150);
      var h1b = heads();
      R.chk.jrnStaysUnsaved = h1b[h1b.length - 1] === J && aligned(20);
      try { if (_kept) { var _cp2 = JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}'); _cp2.lrfix = _kept; localStorage.setItem('penumbra_column_prefs', JSON.stringify(_cp2)); } } catch (e) { }
      // Notes swaps places with V_DATE and stays
      var di = heads().indexOf('3'), ni = heads().indexOf(N);
      rclick(fth(N));
      sub('move'); if (item('move-swap')) item('move-swap').click();
      await sleep(150);
      var sw = allItems().filter(function (e) { return e.textContent.trim() === 'V_DATE'; })[0] || null;
      if (sw) sw.click();
      await sleep(450);
      paint();
      await sleep(150);
      var h2 = heads();
      R.chk.jrnSwap = !!sw && h2.indexOf(N) === di && h2.indexOf('3') === ni && aligned(20);
      // a fresh paint (a reload's: the toggle not there yet) puts it where the saved layout has it
      Array.prototype.forEach.call(document.querySelectorAll('[data-column="' + J + '"]'), function (el) { el.parentNode.removeChild(el); });
      paint();
      await sleep(150);
      var h3 = heads(), po = prefs().order || [];
      R.chk.jrnSaved = po[po.length - 1] === J && h3[h3.length - 1] === J && aligned(20);
      R.info.jrn = { h0: h0, h1: h1, h2: h2, h3: h3, order: po };
    },
    mmore: async function () {
      function visRows() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length; }
      function panelEl() { return document.getElementById('pnbHeadPanel'); }
      function key(k) { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      // Then sort: the next level under the sort already there
      await choose(fth('V_STATUS'), 'sortAsc');
      rclick(fth('V_NAME'));
      R.chk.thenItems = !!item('thenAsc') && !!item('thenDesc') && item('sortAsc').getAttribute('aria-checked') === 'false';
      if (item('thenAsc')) item('thenAsc').click();
      await sleep(600);
      var st = colTexts('V_STATUS', 200), nm = colTexts('V_NAME', 200);
      R.chk.thenSort = !!A() && A().sortKeys().join() === 'V_STATUS,V_NAME' && st.length >= 150
        && st.every(function (v, j) { return j === 0 || st[j - 1].localeCompare(v) <= 0; })
        && nm.every(function (v, j) { return j === 0 || st[j - 1] !== st[j] || nm[j - 1].localeCompare(v) <= 0; });
      // Filter by value: the checklist, its counts, Apply, the box read back, Back, Escape, Clear
      var cnt = {};
      window.__rowsFixture.forEach(function (r) { cnt[r.V_STATUS] = (cnt[r.V_STATUS] || 0) + 1; });
      rclick(fth('V_STATUS'));
      if (item('filter')) item('filter').click();
      await sleep(300);
      var pnl = panelEl(), rowsP = pnl ? Array.prototype.slice.call(pnl.querySelectorAll('.pnb-hp-row')) : [];
      var labels = rowsP.map(function (r) { return r.querySelector('.pnb-hp-v').textContent; });
      R.chk.filterList = labels.join() === 'Closed,Open,Pending' && rowsP.every(function (r) { return r.querySelector('input').checked; })
        && rowsP.every(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, '') === cnt[r.querySelector('.pnb-hp-v').textContent]; });
      R.info.filter = { labels: labels, n: rowsP.map(function (r) { return r.querySelector('.pnb-hp-n').textContent; }), ch: rowsP.map(function (r) { return r.querySelector('input').checked; }), cnt: cnt };
      if (rowsP[0]) rowsP[0].querySelector('input').click();
      if (pnl) pnl.querySelector('[data-hp="apply"]').click();
      await sleep(900);
      R.info.apply = { search: searchVal(), vis: visRows() };
      R.chk.filterApply = searchVal() === 'V_STATUS = /^(?:Open|Pending)$/' && visRows() === cnt.Open + cnt.Pending && !panelEl();
      rclick(fth('V_STATUS'));
      if (item('filter')) item('filter').click();
      await sleep(300);
      pnl = panelEl();
      var ch = pnl ? Array.prototype.map.call(pnl.querySelectorAll('.pnb-hp-row input'), function (x) { return x.checked; }) : [];
      R.chk.filterReopen = ch.join() === 'false,true,true' && !!(pnl && pnl.querySelector('[data-hp="clear"]'));
      if (pnl) pnl.querySelector('[data-hp="back"]').click();
      await sleep(200);
      var bn = menu() && menu().querySelector('.pnb-hm-name');
      R.chk.filterBack = !panelEl() && !!bn && bn.textContent === 'V_STATUS';
      if (item('filter')) item('filter').click();
      await sleep(300);
      var hadPanel = !!panelEl();
      key('Escape');
      await sleep(100);
      R.chk.filterEsc = hadPanel && !panelEl();
      rclick(fth('V_STATUS'));
      if (item('filter')) item('filter').click();
      await sleep(300);
      var clr = panelEl() && panelEl().querySelector('[data-hp="clear"]');   // (2026-10-20, mutfix) no Clear (m-filterkeep: no filter kept): red, not a crash
      if (clr) clr.click();
      await sleep(900);
      R.chk.filterClear = !!clr && searchVal() === '' && visRows() === 300;
      // (Blank) is offered where cells are empty: H_GROUP is null on every 11th row
      var nulls = window.__rowsFixture.filter(function (r) { return r.H_GROUP === null || r.H_GROUP === undefined || String(r.H_GROUP).trim() === ''; }).length;
      var fb = A() && A().filterInfo ? A().filterInfo('H_GROUP') : null, lastV = fb && fb.values[fb.values.length - 1];
      R.chk.filterBlank = nulls > 0 && !!lastV && lastV.v === '' && lastV.all === nulls;            // Show only this column / Show all columns
      await choose(fth('V_NAME'), 'only');
      R.chk.only = shownNames().join() === 'V_NAME' && /Undo/.test(lastToast());
      rclick(fth('V_NAME')); sub('show');
      var onlyDis = !!item('only') && item('only').getAttribute('aria-disabled') === 'true';
      closeMenu();
      await choose(fth('V_NAME'), 'showAll');
      R.chk.showAll = onlyDis && shownNames().length === 20;
      // (round 33) the Reset list went: one column's width comes back from Column widths' Reset this
      // column's width, with Undo (greyed out on a column with no width of the viewer's own)
      window.Penumbra.colWidthsHost.setUser('V_NAME', null);
      window.Penumbra.colWidthsHost.setUser('V_AMOUNT', 300); window.Penumbra.colWidths.apply();
      await sleep(200);
      rclick(fth('V_NAME')); sub('width');
      var oneOff = !!item('resetWidth') && item('resetWidth').getAttribute('aria-disabled') === 'true';
      closeMenu();
      await choose(fth('V_AMOUNT'), 'resetWidth');
      await sleep(300);
      R.chk.resetCol = oneOff && window.Penumbra.colWidthsHost.widthFor('V_AMOUNT') !== 300 && /width reset/.test(lastToast()) && /pnb-colw-undo/.test(lastToast());
      R.info.reset = { oneOff: oneOff, w: window.Penumbra.colWidthsHost.widthFor('V_AMOUNT'), toast: String(lastToast()).slice(0, 80) };
      // Copy column name
      await choose(fth('V_NAME'), 'copyName');
      await sleep(200);
      R.chk.copyName = window.__clip[window.__clip.length - 1] === 'V_NAME';
    },
    mfitnest: async function () {
      // (round 7) Fit on a nested @@JSON column (H_JSON: 1-3 sub-rows) and a multi-line one
      // (H_NL: two words on two lines, a <br>): measured as they lay out
      var H = window.Penumbra.colWidthsHost, W = window.Penumbra.colWidths;
      var l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_JSON' || c.colName === 'H_NL') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      var cv = document.createElement('canvas').getContext('2d');
      function tw(t, font) { cv.font = font; return cv.measureText(String(t).replace(/\s+/g, ' ')).width; }
      function cellsOf(name) {
        var i = hdrIndex(name);
        return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody tr')).filter(function (tr) { return tr.offsetParent; })
          .map(function (tr) { return tr.children[i]; }).filter(Boolean);
      }
      // Fit's ceiling now (60% of the table's visible width, 400..1200): the old measure, every
      // sub-row's text in one line, ran into it
      function capNow() { var bx = fth('H_JSON').closest('#results-wrapper'); return Math.max(400, Math.min(1200, Math.round((bx ? bx.clientWidth : window.innerWidth) * 0.6))); }      async function fitNested(mode) {
        document.body.classList.toggle('disable-auto-expand', mode === 'grow');
        H.setUser('H_JSON', null); W.apply();
        await sleep(300);
        var cells = cellsOf('H_JSON').slice(0, 60).filter(function (td) { return td.querySelector('.nested-json-container'); });
        // the widest cell's text in ONE line: what Fit measured before round 7
        var concat = 0;
        cells.forEach(function (td) { concat = Math.max(concat, tw(td.textContent, getComputedStyle(td).font)); });
        rclick(fth('H_JSON'));
        if (reach('fit')) item('fit').click();
        await sleep(500);
        var w = fth('H_JSON').getBoundingClientRect().width, vis = [];
        cells.forEach(function (td) { Array.prototype.forEach.call(td.querySelectorAll('.nested-json-row > .nested-json-cell'), function (c) { if (c.offsetParent) vis.push(c); }); });
        var bad = vis.filter(function (c) { return lines(c) !== 1 || c.scrollWidth > c.clientWidth + 1; });
        // ...and tight: the column within a few pixels of what the widest sub-table needs, laid
        // out at its natural width - its columns side by side, or (compact: table-layout fixed)
        // its column count times its widest column
        var need = 0;
        cells.forEach(function (td) {
          var t = td.querySelector('.nested-json-container'), row = t && Array.prototype.filter.call(t.children, function (r) { return r.offsetParent && r.classList.contains('nested-json-row'); })[0];
          if (!t || !row) return;
          var ow = t.style.cssText;
          t.style.setProperty('width', 'max-content', 'important');
          t.style.setProperty('table-layout', 'auto', 'important');
          var cw = Array.prototype.map.call(row.children, function (c) { return c.getBoundingClientRect().width; });
          var nat = mode === 'grow' ? t.getBoundingClientRect().width : cw.length * Math.max.apply(null, cw);
          t.style.cssText = ow;
          need = Math.max(need, nat);
        });
        var cs1 = cells[0] ? getComputedStyle(cells[0]) : null;
        var inner = cells[0] ? cells[0].getBoundingClientRect().width - parseFloat(cs1.paddingLeft) - parseFloat(cs1.paddingRight) : 0;
        var slack = inner - need;        // ...and each sub-table inside its column, not spilling past the cell's edge
        var spill = cells.filter(function (td) { var t = td.querySelector('.nested-json-container'); return t && t.getBoundingClientRect().width > td.getBoundingClientRect().width + 1; });
        return { ok: vis.length > 20 && !bad.length && !spill.length && slack < 40, w: w, need: need, slack: slack, concat: concat, n: vis.length, spill: spill.length,
                 bad: bad.slice(0, 3).map(function (c) { return [c.textContent, c.scrollWidth, c.clientWidth, lines(c)]; }) };
      }
      var g = await fitNested('grow'), c = await fitNested('compact');
      R.chk.nestGrow = g.ok;
      R.chk.nestCompact = c.ok;
      // multi-line: each line stays one line, the column narrower than the lines joined
      document.body.classList.add('disable-auto-expand');
      H.setUser('H_NL', null); W.apply();
      await sleep(300);
      var nl = cellsOf('H_NL').slice(0, 40), concatNl = 0;
      nl.forEach(function (td) { concatNl = Math.max(concatNl, tw(td.textContent, getComputedStyle(td).font)); });
      var cs0 = nl[0] ? getComputedStyle(nl[0]) : null, pad = cs0 ? parseFloat(cs0.paddingLeft) + parseFloat(cs0.paddingRight) : 0;
      rclick(fth('H_NL'));
      if (reach('fit')) item('fit').click();
      await sleep(500);
      var w2 = fth('H_NL').getBoundingClientRect().width;
      R.chk.fitLines = nl.length > 10 && nl.every(function (td) { return lines(td) === 2; }) && w2 < concatNl + pad - 10;
      R.info.fitnest = { grow: g, compact: c, nl: { w: w2, concat: concatNl, pad: pad, lines: nl.slice(0, 5).map(function (td) { return lines(td); }) } };
    },
    mfitnote: async function () {
      // (2026-10-20, notefit; user on jjornl: a double press on the Notes column's edge made it "extra
      // long") The newest note in a Notes cell is a box of its own - 16em and wrapping while rows grow,
      // one line cut at 22em while they do not - and its button sets the icon, the count and the note
      // side by side. Fit gives the column what the button takes laid out, never the note's text on one
      // line; a note let out of its box (overflow visible) spills and shows, so it is measured whole.
      var N = '__JOURNAL_NOTES', P = window.Penumbra, H = P.colWidthsHost, W = P.colWidths;
      if (typeof P.journalPaintFor !== 'function' || typeof P.journalMarkLoadedKey !== 'function') { R.info.fitnote = 'no journal hooks'; return; }
      var LONG = 'ok that sounds good to me -- ok that sounds good to me -- ok that sounds good to me -- ok that sounds good to me';
      var SHORT = ['Call the sponsor back', 'Done', 'Budget sent to the PI'];
      window._penumbraJournalKeyColumns = ['V_ID'];
      P.journalMarkLoadedKey();   // the key the report is saved with: the buttons take notes
      window._penumbraToggleState = {};
      window._penumbraRowNoteCounts = {}; window._penumbraRowNotes = {};
      P.journalPaintFor([], true);
      await sleep(200);
      function btns() { return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody td.journal-notes-col .journal-notes-btn')).filter(function (b) { return b.offsetParent; }); }
      function pvs() { return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody td.journal-notes-col .journal-notes-preview')).filter(function (p) { return p.offsetParent; }); }
      var keys = btns().slice(0, 3).map(function (b) { return b.getAttribute('data-row-key'); });
      function notes(texts) {
        window._penumbraRowNoteCounts = {}; window._penumbraRowNotes = {};
        texts.forEach(function (t, i) { window._penumbraRowNoteCounts[keys[i]] = i + 1; window._penumbraRowNotes[keys[i]] = [{ ID: 900 + i, NOTE_TEXT: t }]; });
        P.journalPaintFor([], true);
      }
      function edgeOf(el) { var c = getComputedStyle(el); return parseFloat(c.paddingLeft) + parseFloat(c.paddingRight) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth); }
      var cv = document.createElement('canvas').getContext('2d');
      function tw(t, font) { cv.font = font; return cv.measureText(t).width; }
      function r1(x) { return Math.round(x * 10) / 10; }
      // what the widest notes cell takes laid out: the column made far wider than any button
      async function natural() {
        H.setUser(N, 1100); W.apply(); await sleep(250);
        var w = 0;
        pvs().forEach(function (p) { w = Math.max(w, p.closest('.journal-notes-btn').getBoundingClientRect().width + edgeOf(p.closest('td'))); });
        return w;
      }
      // the double press's Fit (the API that and the menu's item both run)
      async function fitNow() {
        H.setUser(N, null); W.apply(); await sleep(200);
        var ok = W.fit(fth(N)); await sleep(400);
        return ok ? fth(N).getBoundingClientRect().width : 0;
      }
      // 1. rows that grow: every note wraps in its 16em box - the column fits the button, the box whole
      notes([LONG, SHORT[0], SHORT[1]]);
      document.body.classList.add('disable-auto-expand');
      await sleep(200);
      var p0 = pvs()[0], font = p0 ? getComputedStyle(p0).font : '', fs = p0 ? parseFloat(getComputedStyle(p0).fontSize) : 0;
      var oneLine = tw(LONG, font);
      var natG = await natural(), wG = await fitNow();
      var pvG = pvs().map(function (p) { return r1(p.getBoundingClientRect().width); });
      R.chk.noteGrow = pvs().length === 3 && natG > 100 && oneLine > natG + 150 && wG >= natG - 0.5 && wG <= natG + 6 && pvG.every(function (x) { return Math.abs(x - 16 * fs) < 1; });
      // 2. consistent height: one line, the long note cut at its 22em, the short ones whole
      document.body.classList.remove('disable-auto-expand');
      await sleep(200);
      var natC = await natural(), wC = await fitNow();
      var pc = pvs(), longC = pc[0] ? pc[0].clientWidth : 0, cutC = pc.slice(1).filter(function (p) { return p.scrollWidth > p.clientWidth + 1; }).length;
      R.chk.noteCompact = pc.length === 3 && natC > 100 && oneLine > natC + 150 && wC >= natC - 0.5 && wC <= natC + 6 && Math.abs(longC - 22 * fs) < 1.5 && !cutC;
      // 3. short notes only: the icon, the count and the note side by side - none cut
      notes(SHORT);
      await sleep(200);
      var natS = await natural(), wS = await fitNow();
      var cutS = pvs().filter(function (p) { return p.scrollWidth > p.clientWidth + 1; }).map(function (p) { return p.textContent + ' ' + p.clientWidth + '/' + p.scrollWidth; });
      R.chk.noteShort = pvs().length === 3 && natS > 60 && wS >= natS - 0.5 && wS <= natS + 6 && !cutS.length;
      // 4. a note let out of its box (overflow visible): it spills past its 22em and shows - measured whole
      notes([LONG, SHORT[0], SHORT[1]]);
      var sp = document.head.appendChild(document.createElement('style'));
      sp.textContent = '#resultsTable td.journal-notes-col .journal-notes-preview { overflow: visible !important; text-overflow: clip !important; }';
      await sleep(200);
      var wP = await fitNow(), q = pvs()[0], tdq = q ? q.closest('td') : null, rg = document.createRange();
      if (q) rg.selectNodeContents(q);
      var textEnd = q ? rg.getBoundingClientRect().right : 0, room = tdq ? tdq.getBoundingClientRect().right - parseFloat(getComputedStyle(tdq).paddingRight) : 0;
      var capP = Math.max(400, Math.min(1200, Math.round((fth(N).closest('#results-wrapper') || document.documentElement).clientWidth * 0.6)));
      R.chk.noteSpill = !!q && wP > 0 && oneLine + 60 < capP && textEnd <= room + 1;
      sp.remove();
      R.info.fitnote = { fs: fs, oneLine: r1(oneLine), grow: { nat: r1(natG), w: r1(wG), pv: pvG }, compact: { nat: r1(natC), w: r1(wC), long: longC, cut: cutC },
        short: { nat: r1(natS), w: r1(wS), cut: cutS }, spill: { w: r1(wP), end: r1(textEnd), room: r1(room), cap: capP }, keys: keys };
    },
    mnest: async function () {
      // (round 23) a nested-table column (H_JSON, @@JSON): no Filter by value, Column stats counts the
      // tables and the rows inside them and lists no values; a right-click on a sub-cell filters to that
      // value in its SUB-column; the cell around the sub-table offers no value items
      var l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      var th = fth('H_JSON');
      R.chk.nestOpens = !!th && rclick(th) && !!menu();
      var a0 = acts();
      R.chk.nestNoFilter = a0.indexOf('filter') < 0 && a0.indexOf('stats') >= 0 && a0.indexOf('sortAsc') >= 0;
      sub('stats');
      var inf = infoMap(), withT = window.__rowsFixture.filter(function (r) { return r.H_JSON; }).length;
      var subRows = window.__rowsFixture.reduce(function (t, r) { return t + (r.H_JSON ? JSON.parse(r.H_JSON.substring(6)).length : 0); }, 0);
      R.chk.nestStats = inf['With a table'] === String(withT) && inf['Empty'] === String(300 - withT) && inf['Rows inside the tables'] === subRows.toLocaleString() && !item('stats-top-0') && !inf['Unique'];
      R.info.nest = { acts: a0, inf: inf, withT: withT, subRows: subRows };
      closeMenu();
      // a sub-cell: SUB_NAME in the first nested row of the first row that has a table
      var k = hdrIndex('H_JSON'), td = null, trs = document.querySelectorAll('#resultsTable tbody tr');
      for (var i = 0; i < trs.length && !td; i++) { var c = trs[i].children[k]; if (c && c.querySelector('.nested-json-row .nested-json-cell')) td = c; }
      var hdrCells = td ? td.querySelectorAll('.nested-json-header > *') : [], nameIdx = -1;
      for (var h = 0; h < hdrCells.length; h++) { if (hdrCells[h].textContent.replace(/[▲▼]/g, '').replace(/\s+/g, ' ').trim() === 'SUB_NAME') nameIdx = h; }
      var row0 = td ? td.querySelector('.nested-json-row') : null, subCell = (row0 && nameIdx >= 0) ? row0.children[nameIdx] : null, v = subCell ? subCell.textContent.trim() : '';
      R.chk.nestSubOpens = !!subCell && rclick(subCell) && !!menu() && !!reach('cellFilter') && item('cellFilter').textContent.indexOf('"' + v + '"') >= 0 && !!item('cellExclude') && !!item('copyMenu') && !!reach('cellCopy');   // (2026-10-27, copymenu) in the Copy list
      R.info.nestSub = { v: v, acts: acts(), nameIdx: nameIdx, hdr: Array.prototype.map.call(hdrCells, function (x) { return x.textContent.trim().slice(0, 12); }) };
      closeMenu(); rclick(subCell); reach('cellFilter');   // (2026-10-27, fltmenu) through the Filter list (the Copy list opened above)
      if (item('cellFilter')) item('cellFilter').click();
      await sleep(900);
      var want = window.__rowsFixture.filter(function (r) { return r.H_JSON && JSON.parse(r.H_JSON.substring(6)).some(function (x) { return String(x.SUB_NAME) === v; }); }).length;
      var vis = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length;
      // (2026-11-26, nestqual) since jsonsweep2 B13 (e42ff7e) Filter to ADDS the value through headerMenu.filterAdd, which writes
      // the filter strip's COL = /^(?:v)$/ (it wrote SUB_NAME = //v// by replacing the whole box); a plain fixture value, no escaping
      R.chk.nestSubFilter = /^\w+$/.test(v) && searchVal() === 'SUB_NAME = /^(?:' + v + ')$/' && vis === want && want > 0;
      R.info.nestFilter = { search: searchVal(), vis: vis, want: want };
      (function (t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); })('');
      await sleep(900);
      // the cell around the sub-table: the column's menu, no value items
      R.chk.nestPadOpens = !!td && rclick(td) && !!menu() && !item('cellFilter') && !item('cellCopy') && acts().indexOf('sortAsc') >= 0
        && !!reach('copyRow') && !item('cellCopy');   // (2026-10-27, copymenu) its Copy list: the row, the column's name, no value
      closeMenu();
      // (round 30) Consistent row height: the panel's switch as a checked item on the nested column
      // (not on a plain one); a pick flips the switch and the body class, the preference with it
      var tg = document.getElementById('spRowExpandToggle'), was = !document.body.classList.contains('disable-auto-expand');
      // (round 31) the panel syncs its checkbox only when it opens: a stale checkbox must not mislead the item
      if (tg) { tg.checked = !was; }
      rclick(th);
      var rhItem = item('rowHeight');
      R.chk.nestRowHeight = !!tg && !!rhItem && rhItem.getAttribute('aria-checked') === String(was) && tg.checked === was;
      closeMenu();
      rclick(fth('V_NAME'));
      R.chk.nestRowHeightPlain = !!menu() && !!item('rowHeight');   // (round 33) every column's menu carries it
      closeMenu();
      var flipped = await choose(th, 'rowHeight');
      R.chk.nestRowHeightFlips = flipped && !!tg && tg.checked === !was && document.body.classList.contains('disable-auto-expand') === was
        && rclick(th) && item('rowHeight').getAttribute('aria-checked') === String(!was);
      R.info.rowHeight = { was: was, now: tg && tg.checked, cls: document.body.classList.contains('disable-auto-expand') };
      closeMenu();
      if (tg && tg.checked !== was) { await choose(th, 'rowHeight'); }
      // (round 24) a sub-cell that is a LINK (fi-epa-c's resolver links): a right-click on the link
      // opens the menu, Filter to its text, Copy this value; (round 25) no link items of our own,
      // a footer names the way to the browser's menu; a header's menu has no footer
      var subId = (row0 && hdrCells.length) ? row0.children[0] : null, idText = subId ? subId.textContent.trim() : '';
      if (subId) { subId.innerHTML = '<a href="https://example.test/x?id=' + encodeURIComponent(idText) + '">' + idText + '</a>'; }
      var lnk = subId ? subId.querySelector('a') : null;
      R.chk.nestLinkOpens = !!lnk && rclick(lnk) && !!menu() && !!reach('cellFilter') && item('cellFilter').textContent.indexOf('"' + idText + '"') >= 0
        && !!reach('cellCopy') && !item('cellOpenLink') && !item('cellCopyLink');   // (2026-10-27, copymenu) in the Copy list
      var foot = menu() && menu().querySelector('.pnb-hm-foot');
      R.chk.nestLinkFoot = !!foot && /Shift\+right-click/.test(foot.textContent);
      R.info.nestLink = { idText: idText, acts: acts(), foot: foot && foot.textContent };
      closeMenu();
      rclick(fth('V_NAME'));
      R.chk.nestNoFoot = !!menu() && !menu().querySelector('.pnb-hm-foot');
      closeMenu();
      // (round 25) the browser's own menu: Shift with the right-click is not intercepted; a second
      // right-click on the same spot while ours is open (the right button's mousedown closes it)
      // is not either; a right-click on ANOTHER heading while ours is open opens ours there
      function rclickS(el) { var r = el.getBoundingClientRect(); return !el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, shiftKey: true, clientX: Math.round(r.left + 6), clientY: Math.round(r.top + 6) })); }
      function mdown(el) { var r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: Math.round(r.left + 6), clientY: Math.round(r.top + 6) })); }
      var thN = fth('V_NAME'), thS = fth('V_STATUS');
      R.chk.nativeShift = !rclickS(thN) && !menu();
      var open1 = rclick(thN) && !!menu();
      mdown(thN); var second = rclick(thN);
      R.chk.nativeSecond = open1 && !second && !menu();
      var open2 = rclick(thN) && !!menu();
      mdown(thS); var other = rclick(thS);
      R.chk.nativeOther = open2 && other && !!menu() && menu().querySelector('.pnb-hm-name').textContent === 'V_STATUS';
      R.info.native = { open1: open1, second: second, open2: open2, other: other };
      closeMenu();
      // a cell too: the second right-click on the same cell steps aside
      var c0 = document.querySelector('#resultsTable tbody tr td[data-column]:not([data-column="#"])');
      var copen = !!c0 && rclick(c0) && !!menu(); if (c0) { mdown(c0); }
      R.chk.nativeSecondCell = copen && !!c0 && !rclick(c0) && !menu();
      closeMenu();
      rclick(lnk); reach('cellFilter'); if (item('cellFilter')) item('cellFilter').click();
      await sleep(900);
      var vis2 = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length;
      var want2 = window.__rowsFixture.filter(function (r) { return r.H_JSON && JSON.parse(r.H_JSON.substring(6)).some(function (x) { return String(x.SUB_ID) === idText; }); }).length;
      R.chk.nestLinkFilter = /^\w+$/.test(idText) && searchVal() === 'SUB_ID = /^(?:' + idText + ')$/' && vis2 === want2 && want2 > 0;   // (nestqual) B13's form
      R.info.nestLinkFilter = { search: searchVal(), vis: vis2, want: want2 };
      (function (t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); })('');
      await sleep(900);
    },
    mcell: async function () {
      // (round 8) the cell menu
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return tr.style.display !== 'none' && !tr.classList.contains('search-hidden'); }); }
      function visRows() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length; }
      function cellAt(name, i) { var k = hdrIndex(name), tr = visTrs()[i || 0]; return tr ? tr.children[k] : null; }
      function setSearch(t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); }
      var cnt = {};
      window.__rowsFixture.forEach(function (r) { cnt[r.V_STATUS] = (cnt[r.V_STATUS] || 0) + 1; });
      var c0 = cellAt('V_STATUS', 0), v0 = c0.textContent.trim();
      var prevented = rclick(c0), a = acts();
      // (2026-10-27, fltmenu) the Filter list first (Filter to, Exclude in it), then Copy
      R.chk.cellOpens = prevented && !!menu() && a[0] === 'filterMenu' && a[1] === 'copyMenu' && !!reach('cellFilter') && subActs()[1] === 'cellExclude'
        && item('cellFilter').textContent.indexOf('"' + v0 + '"') >= 0 && c0.classList.contains('pnb-hm-cell')
        && menu().querySelector('.pnb-hm-name').textContent === 'V_STATUS' && a.indexOf('sortAsc') > 1;
      if (item('cellFilter')) item('cellFilter').click();
      await sleep(900);
      R.chk.cellFilter = searchVal() === 'V_STATUS = /^(?:' + v0 + ')$/' && visRows() === cnt[v0] && !c0.classList.contains('pnb-hm-cell');
      // a second value of the column joins the first (its cells are filtered out now: the call itself)
      var other = ['Open', 'Closed', 'Pending'].filter(function (x) { return x !== v0; })[0];
      A().filterAdd('V_STATUS', other, false);
      await sleep(900);
      R.chk.cellAdd = searchVal() === 'V_STATUS = /^(?:' + v0 + '|' + other + ')$/' && visRows() === cnt[v0] + cnt[other];
      setSearch('');
      await sleep(900);
      var c1 = cellAt('V_STATUS', 0), v1 = c1.textContent.trim();
      rclick(c1); reach('cellExclude');
      if (item('cellExclude')) item('cellExclude').click();
      await sleep(900);
      R.chk.cellExclude = searchVal() === 'V_STATUS != /^(?:' + v1 + ')$/' && visRows() === 300 - cnt[v1];
      setSearch('');
      await sleep(900);
      // Copy this value: the text the cell shows
      var c2 = cellAt('V_NAME', 1);
      rclick(c2);
      reach('cellCopy');   // (2026-10-27, copymenu) through the Copy list
      if (item('cellCopy')) item('cellCopy').click();
      await sleep(300);
      R.chk.cellCopy = window.__clip[window.__clip.length - 1] === c2.innerText.trim();
      // a formatted amount filters by its VALUE
      window.Penumbra.setColOpt('V_AMOUNT', 'format', 'currency:0');
      await sleep(300);
      var c3 = cellAt('V_AMOUNT', 2), shown = c3.textContent.trim(), raw = c3.getAttribute('data-pnb-raw');
      rclick(c3); reach('cellFilter');
      var rawLbl = item('cellFilter') ? item('cellFilter').textContent : '';
      if (item('cellFilter')) item('cellFilter').click();
      await sleep(900);
      var same = window.__rowsFixture.filter(function (r) { return r.V_AMOUNT === raw; }).length;
      // (cfmt2, 2026-10-30, the user) the item names the value as SHOWN ($51,361), the filter keeps the stored one
      R.chk.cellRaw = !!raw && shown !== raw && rawLbl.indexOf(shown) >= 0 && rawLbl.indexOf(raw) < 0 && same > 0 && visRows() === same;
      R.info.raw = { shown: shown, raw: raw, lbl: rawLbl, box: searchVal(), vis: visRows() };
      setSearch('');
      await sleep(900);
      // an empty cell: Filter to blanks (H_GROUP is null on every 11th row)
      var l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_GROUP') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      var gk = hdrIndex('H_GROUP'), blankTd = null;
      visTrs().some(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1]; if (r && (r.H_GROUP === null || r.H_GROUP === undefined)) { blankTd = tr.children[gk]; return true; } return false; });
      var nulls = window.__rowsFixture.filter(function (r) { return r.H_GROUP === null || r.H_GROUP === undefined; }).length;
      rclick(blankTd); reach('cellFilter');
      var bl = item('cellFilter') ? item('cellFilter').textContent : '';
      if (item('cellFilter')) item('cellFilter').click();
      await sleep(900);
      R.chk.cellBlank = !!blankTd && /Filter to blanks/.test(bl) && searchVal() === 'H_GROUP = /^(?:)$/' && visRows() === nulls;
      setSearch('');
      await sleep(900);
      // the browser's menu stays for a link and selected text; (round 20) a '#' cell opens the
      // '#' column's menu, without a value of its own
      var trs = visTrs(), num = trs[0].cells[0], link = trs[0].querySelector('td a');
      var nmTd = cellAt('V_NAME', 4), rg = document.createRange();
      var nativeNum = rclick(num) && !!menu() && acts().indexOf('cellCopy') < 0 && acts().indexOf('sortAsc') >= 0;
      closeMenu();
      var nativeLink = !!link && !rclick(link) && !menu();
      rg.selectNodeContents(nmTd); window.getSelection().removeAllRanges(); window.getSelection().addRange(rg);
      var nativeSel = !rclick(nmTd) && !menu();
      window.getSelection().removeAllRanges();
      R.chk.cellNatives = nativeNum && nativeLink && nativeSel;
      R.info.natives = [nativeNum, nativeLink, nativeSel];
      // from the keyboard: under the cell, and back to it on Escape
      var c4 = cellAt('V_NAME', 3);
      if (!c4.hasAttribute('tabindex')) c4.setAttribute('tabindex', '-1');
      c4.focus();
      rclick(c4, true);
      var mr = menu() ? menu().getBoundingClientRect() : null, cr = c4.getBoundingClientRect();
      // under the cell - or, the menu taller than the room below, lifted to end at the window's foot
      var under = !!mr && Math.abs(mr.left - cr.left) <= 2 && (Math.abs(mr.top - cr.bottom) <= 2 || Math.abs(mr.bottom - (window.innerHeight - 4)) <= 2);
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      R.chk.cellKbd = under && !menu() && document.activeElement === c4;
      R.info.kbd = { under: under, mr: mr && [mr.left, mr.top], cr: [cr.left, cr.bottom], open: !!menu(), act: document.activeElement && (document.activeElement.tagName + '.' + document.activeElement.className), same: document.activeElement === c4 };
    },
    mperf: async function () {
      // (perf) one Move right of V_NAME on a big report, timed: the call itself, and to the
      // next frame. run.py with PNB_PROFILE=<file> records a CPU profile of exactly this.
      window.__PERF_READY = true;
      await until(function () { return window.__PERF_GO; }, 120000);
      var l = A().layout(), i = -1;
      l.cols.forEach(function (c, k) { if (c.colName === 'V_NAME') i = k; });
      var it = l.cols.splice(i, 1)[0];
      l.cols.splice(i + 1, 0, it);
      var t0 = performance.now();
      A().applyLayout(l);
      var t1 = performance.now();
      await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 0); }); });
      var t2 = performance.now();
      R.info.perf = { sync: Math.round(t1 - t0), toFrame: Math.round(t2 - t0), rows: document.querySelectorAll('#resultsTable tbody tr').length,
        cells: document.querySelectorAll('#resultsTable tbody td').length, order: shownNames().slice(0, 4) };
      R.chk.done = shownNames()[2] === 'V_NAME';
    },
    msubs: async function () {
      // (round 12, 13) the menu reorganized: the top level, and the lists beside an item
      var H = window.Penumbra.colWidthsHost, W = window.Penumbra.colWidths;
      H.setUser('V_DATE', 280); W.apply();
      window.Penumbra.setColOpt('V_AMOUNT', 'format', 'number:1');
      await sleep(300);
      function key(k) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      function over(el) { if (el) el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true })); }
      rclick(fth('V_NAME'));
      var a = acts(), want = ['sortAsc', 'sortDesc', 'copyMenu', 'filter', 'stats', 'width', 'rowHeight', 'options', 'move', 'show', 'freeze', 'hide', 'calc', 'groupBy', 'clearPrefs'];   // (menufix2 P4: Freeze, then Hide) (copymenu 3) Copy above Filter by value...   // (round 33) the sizes up the menu, one clear-all item at its foot; (2026-10-27, copymenu) Copy
      var pos = want.map(function (x) { return (x === 'groupBy' && a.indexOf(x) < 0) ? a.indexOf('groupByList') : a.indexOf(x); });   // (delimgroup) or its list
      R.chk.topOrder = pos.every(function (p, i) { return p >= 0 && (i === 0 || p > pos[i - 1]); })
        && menu().querySelectorAll('.pnb-hm-sep').length === 4 && ['move-left', 'only', 'reset', 'resetAll', 'resets', 'fit', 'fitAll', 'stats-top-0', 'pivot', 'chart', 'copy-comma', 'copy', 'copyName'].every(function (x) { return a.indexOf(x) < 0; });
      R.chk.noChips = !menu().querySelector('.pnb-hm-row');
      var subs = ['move', 'show', 'copyMenu', 'calc', 'width'];   // (2026-10-27, copymenu) Copy, the copies' list
      R.chk.arrows = subs.every(function (x) { return !!item(x) && !!item(x).querySelector('.pnb-hm-arrow') && item(x).getAttribute('aria-haspopup') === 'menu' && item(x).getAttribute('aria-expanded') === 'false'; })
        && !!item('hide') && !item('hide').querySelector('.pnb-hm-arrow');   // (2026-10-27, copymenu) a plain item, no arrow (Copy column name is in the Copy list)
      var showNote = item('show').querySelector('.pnb-hm-note');
      R.chk.showLabel = item('show').querySelector('.pnb-hm-label').textContent === 'Show column(s)' && !!showNote && /^\d+ hidden$/.test(showNote.textContent)
        && item('move').querySelector('.pnb-hm-label').textContent === 'Move column' && !!item('copyMenu') && item('copyMenu').querySelector('.pnb-hm-label').textContent === 'Copy';   // (2026-10-27, copymenu; no crash where there is none)
      R.info.top = a;
      // a click on the item: its list beside it, the menu still there, the item marked
      sub('move');
      var sp = subPanel(), mr = menu().getBoundingClientRect(), ir = item('move').getBoundingClientRect(), sr = sp ? sp.getBoundingClientRect() : null;
      var ma = subActs(), ml = subLabels();
      R.chk.moveList = !!sp && ma.indexOf('back') < 0 && ['move-left', 'move-right', 'move-start', 'move-end', 'move-swap'].every(function (x) { return ma.indexOf(x) >= 0; })
        && ml.indexOf('To the start') >= 0 && ml.indexOf('To the end') >= 0 && ml.indexOf('Swap with...') >= 0 && !!item('move-swap').querySelector('.pnb-hm-arrow')
        && !!menu() && !!item('sortAsc') && item('move').getAttribute('aria-expanded') === 'true';
      R.chk.flyPos = !!sr && Math.abs(sr.left - (mr.right - 2)) <= 2 && Math.abs(sr.top - (ir.top - 5)) <= 3;
      R.info.fly = sr ? { sub: [sr.left, sr.top], menu: [mr.right, mr.top], item: [ir.left, ir.top] } : null;
      // a third level: Swap with... beside the Move list, on hover
      over(item('move-swap'));
      await sleep(350);
      R.chk.nested = document.querySelectorAll('.pnb-hm-sub').length === 2 && !!anyHead() && anyHead().textContent === 'Swap places with'
        && subLabels().indexOf('V_ID') >= 0 && subLabels().indexOf('V_NAME') < 0;
      // hover: another item with a list switches the list; one without closes it
      over(item('show'));
      await sleep(450);
      var sa = subActs(), head = anyHead();
      R.chk.hoverSwitch = document.querySelectorAll('.pnb-hm-sub').length === 1 && sa.indexOf('only') >= 0 && sa.indexOf('move-left') < 0
        && item('move').getAttribute('aria-expanded') === 'false' && item('show').getAttribute('aria-expanded') === 'true';
      R.chk.showList = sa.indexOf('back') < 0 && sa.indexOf('show-0') >= 0 && sa.indexOf('only') >= 0 && sa.indexOf('showAll') >= 0 && !!head && head.textContent === 'Show a hidden column here'
        && subLabels().indexOf('H_NUM') >= 0 && subLabels().indexOf('Show only this column') >= 0 && subLabels().indexOf('Show all columns') >= 0;
      over(item('hide'));
      await sleep(450);
      R.chk.hoverCloses = !subPanel() && !!menu() && item('show').getAttribute('aria-expanded') === 'false';
      over(item('calc'));
      await sleep(350);
      var ca = subActs(), cl = subLabels();
      R.chk.hoverOpens = !!subPanel() && ca.indexOf('calc-left') >= 0;
      R.chk.calcList = ca.indexOf('back') < 0 && ['calc-left', 'calc-right', 'calc-start', 'calc-end'].every(function (x) { return ca.indexOf(x) >= 0; }) && cl.indexOf('At the start') >= 0;
      closeMenu(); rclick(fth('V_NAME')); reach('copy'); sub('copy');   // (2026-10-27, copymenu) through the Copy list
      var pa = subActs();
      R.chk.copyList = pa.indexOf('back') < 0 && pa.indexOf('copyName') < 0 && ['copy-space', 'copy-comma', 'copy-newline', 'copy-other'].every(function (x) { return pa.indexOf(x) >= 0; })
        && !!anyHead() && anyHead().textContent === 'Delimited by' && menu().querySelector('.pnb-hm-name').textContent === 'V_NAME';
      // (round 33) Column widths: one list (this column, every column, the page, the resets); the Reset
      // list became one item at the foot, Clear all customizations...
      closeMenu(); rclick(fth('V_NAME')); sub('width');
      var ra = subActs(), rl = subLabels(), clearIt = item('clearPrefs');
      R.chk.resetList = ra.indexOf('back') < 0 && ['fit', 'fitAll', 'fitPage', 'resetWidth', 'resetWidths'].every(function (x) { return ra.indexOf(x) >= 0; })
        && rl.indexOf('Fit this column width to contents') >= 0 && rl.indexOf('Fit all column widths to contents') >= 0 && rl.indexOf('Fit all column widths to page') >= 0 && rl.indexOf("Reset this column's width") >= 0 && rl.indexOf('Reset all column widths') >= 0
        && !!clearIt && clearIt.querySelector('.pnb-hm-label').textContent === 'Clear all customizations...' && !clearIt.querySelector('.pnb-hm-arrow')
        // (2026-11-17) ...and no Reset list beside it: since ab526da (2026-11-02, clearLast) the menu adds the clear item at its foot
        // whenever buildItems left none there, so the item alone no longer shows the list is gone (mutant c-flyout stayed green here)
        && !item('resets');
      R.info.lists = { move: ma, show: sa, calc: ca, copy: pa, reset: ra };
      // Clear all custom preferences: the Settings panel's button, clicked - its confirm
      // lists what is saved (the format set above), and a No leaves it all in place
      var asked = [], clicks = 0, btn = document.getElementById('spClearStorage');
      if (btn) btn.addEventListener('click', function () { clicks++; });
      var oc = window.confirm;
      window.confirm = function (m) { asked.push(String(m)); return false; };
      var ran = await choose(fth('V_NAME'), 'clearPrefs');
      await sleep(300);
      window.confirm = oc;
      var kept = prefs();
      R.chk.clearPanel = ran && clicks === 1 && asked.length === 1 && /Column options/.test(asked[0]) && /Column widths/.test(asked[0])
        && !!(kept.colopt && kept.colopt.V_AMOUNT) && H.widthFor('V_DATE') === 280;
      R.info.clear = { ran: ran, clicks: clicks, asked: asked.map(function (x) { return x.slice(0, 200); }) };
      // the keyboard: ArrowRight opens the list and enters it, ArrowLeft comes back, Escape
      // closes all of it; so does a click outside
      var th = fth('V_NAME');
      if (!th.hasAttribute('tabindex')) th.setAttribute('tabindex', '0');
      closeMenu(); rclick(th, true);
      item('move').focus();
      key('ArrowRight');
      await sleep(50);
      R.chk.kbdOpens = !!subPanel() && document.activeElement === item('move-left') && document.activeElement.closest('.pnb-hm-sub') === subPanel();
      key('ArrowDown');
      var downStays = document.activeElement === item('move-right');
      key('ArrowLeft');
      await sleep(50);
      R.chk.kbdBack = downStays && !subPanel() && document.activeElement === item('move') && !!menu();
      key('ArrowRight');
      await sleep(50);
      var hadSub = !!subPanel();
      key('Escape');
      R.chk.escAll = hadSub && !menu() && !document.querySelector('.pnb-hm-sub') && document.activeElement === th;
      rclick(th); sub('move'); sub('move-swap');
      hadSub = document.querySelectorAll('.pnb-hm-sub').length === 2;
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      R.chk.outsideAll = hadSub && !menu() && !document.querySelector('.pnb-hm-sub');
    },
    mreset: async function () {
      // (round 11) Reset all columns: every column back to the report's, with an Undo
      var H = window.Penumbra.colWidthsHost, W = window.Penumbra.colWidths;
      function off() { var it = item('resetAll'); return !!it && it.getAttribute('aria-disabled') === 'true'; }
      // the Undo of the Reset all notice itself (an older notice's would stand in for it)
      function ub() {
        var b = Array.prototype.filter.call(document.querySelectorAll('.zz-toast .pnb-hm-undo'), function (x) { return /Reset all columns/.test(x.parentNode.textContent) && !x.disabled; });
        return b.length ? b[b.length - 1] : null;
      }
      var BASE_SHOWN = shownNames(), BASE_ALL = allNames(), F0 = A().frozen();
      rclick(fth('V_NAME')); sub('resets');
      R.chk.raItem = !!item('resetAll');
      R.chk.raOffClean = off();
      closeMenu();
      // the viewer's changes: a move, a hide, a hidden column shown, a format, shading,
      // a summary, a width and a Freeze
      await choose(fth('V_NAME'), 'move-end');
      await choose(fth('V_DATE'), 'hide');
      var l = A().layout(), hcol = l.cols.filter(function (c) { return !c.visible; })[0];
      hcol.visible = true;
      A().applyLayout(l);
      window.Penumbra.setColOpt('V_AMOUNT', 'format', 'number:1');
      window.Penumbra.setColOpt('V_AMOUNT', 'shade', 'bar');
      window.Penumbra.setColSummary('V_AMOUNT', 'avg');
      H.setUser('V_STATUS', 300); W.apply();
      A().setFrozen(2);
      await sleep(300);
      var C_SHOWN = shownNames(), C_ALL = allNames(), p1 = prefs();
      R.info.custom = { shown: C_SHOWN, hid: hcol.colName, prefs: p1, frozen: A().frozen(), f0: F0 };
      var setUp = C_SHOWN.join() !== BASE_SHOWN.join() && p1.colopt && p1.colopt.V_AMOUNT && p1.shade && p1.shade.V_AMOUNT === 'bar'
        && p1.summaries && p1.summaries.V_AMOUNT === 'avg' && H.widthFor('V_STATUS') === 300 && A().frozen() === 2;
      rclick(fth('V_ID')); sub('resets');
      R.chk.raOnCustom = setUp && !!item('resetAll') && !off();
      closeMenu();
      // Reset all
      var ran = await choose(fth('V_ID'), 'resetAll');
      await sleep(400);
      var p2 = prefs();
      R.info.reset = { ran: ran, shown: shownNames(), all: allNames().slice(0, 8), prefs: p2, frozen: A().frozen(), w: H.widthFor('V_STATUS'), toast: lastToast().slice(0, 200) };
      R.chk.raLayout = ran && shownNames().join() === BASE_SHOWN.join() && allNames().join() === BASE_ALL.join();
      R.chk.raCells = R.chk.raLayout && rowsOk('V_NAME', 30) && rowsOk('V_AMOUNT', 30) && rowsOk('V_DATE', 30);
      R.chk.raPref = ran && !p2.order && !p2.visible;
      R.chk.raFmt = ran && !(p2.colopt && p2.colopt.V_AMOUNT);
      R.chk.raShade = ran && !(p2.shade && p2.shade.V_AMOUNT);
      R.chk.raSum = ran && !(p2.summaries && p2.summaries.V_AMOUNT);
      R.chk.raWidth = ran && H.userDiff().length === 0 && H.widthFor('V_STATUS') !== 300;
      R.chk.raFreeze = ran && A().frozen() === F0 && typeof p2.frozen !== 'number';
      R.chk.raToast = /Reset all columns/.test(lastToast()) && /pnb-hm-undo/.test(lastToast());
      rclick(fth('V_ID')); sub('resets');
      R.chk.raOffAfter = ran && off();
      closeMenu();
      // Undo: all of it back
      var b = ub();
      if (b) b.click();
      b = ran && !!b;
      await sleep(500);
      var p3 = prefs();
      R.info.undo = { shown: shownNames(), prefs: p3, frozen: A().frozen(), w: H.widthFor('V_STATUS') };
      R.chk.unLayout = !!b && shownNames().join() === C_SHOWN.join() && allNames().join() === C_ALL.join();
      R.chk.unCells = R.chk.unLayout && rowsOk('V_NAME', 30) && rowsOk(hcol.colName, 30);
      R.chk.unFmt = !!b && !!(p3.colopt && p3.colopt.V_AMOUNT && p3.colopt.V_AMOUNT.fmt === 'number:1');
      R.chk.unShade = !!b && !!(p3.shade && p3.shade.V_AMOUNT === 'bar');
      R.chk.unSum = !!b && !!(p3.summaries && p3.summaries.V_AMOUNT === 'avg');
      R.chk.unWidth = !!b && H.widthFor('V_STATUS') === 300;
      R.chk.unFreeze = !!b && A().frozen() === 2;
      // a format alone: Reset all and its Undo leave the layout following the report
      await choose(fth('V_ID'), 'resetAll');
      await sleep(300);
      window.Penumbra.setColOpt('V_AMOUNT', 'format', 'number:2');
      await sleep(100);
      var ran2 = await choose(fth('V_ID'), 'resetAll');
      await sleep(300);
      var fmtGone = !(prefs().colopt && prefs().colopt.V_AMOUNT);
      b = ub();
      if (b) b.click();
      b = ran2 && !!b;
      await sleep(400);
      var p4 = prefs();
      R.chk.unFmtOnly = ran2 && fmtGone && !!b && !p4.order && !p4.visible && !!(p4.colopt && p4.colopt.V_AMOUNT && p4.colopt.V_AMOUNT.fmt === 'number:2')
        && shownNames().join() === BASE_SHOWN.join();
      R.info.fmtOnly = { ran2: ran2, fmtGone: fmtGone, prefs: p4 };
    },
    mbucket: async function () {
      // (round 16) Filter by value's Ranges for a currency column: about six ranges with
      // their counts, an unbroken span written as the low and high bound, open ends, Clear
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }); }
      function visRows() { return visTrs().length; }
      function panelEl() { return document.getElementById('pnbHeadPanel'); }
      function rowsP() { var p = panelEl(); return p ? Array.prototype.slice.call(p.querySelectorAll('.pnb-hp-row')) : []; }
      function num(t) { var x = String(t).replace(/[$,\s]/g, ''); return /^-?\d+(\.\d+)?$/.test(x) ? parseFloat(x) : null; }
      function visAmounts() { return visTrs().map(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1]; return r ? num(r.V_AMOUNT) : null; }); }
      function key(k) { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      async function openFilter(name) { closeMenu(); rclick(fth(name)); if (item('filter')) item('filter').click(); await sleep(300); return panelEl(); }
      var pnl = await openFilter('V_AMOUNT');
      var modes = pnl ? pnl.querySelectorAll('.pnb-hp-mode') : [], mr = pnl && pnl.querySelector('[data-hp="mode-ranges"]');
      R.chk.bkModes = modes.length === 2 && !!mr && mr.getAttribute('aria-selected') === 'true' && pnl.querySelector('[data-hp="find"]').style.display === 'none';
      if (modes.length !== 2) {   // (the control: live has no Ranges) the text column's panel alone
        key('Escape');
        pnl = await openFilter('V_NAME');
        R.chk.bkText = !!pnl && !pnl.querySelector('[data-hp="mode-ranges"]') && rowsP().length > 20;   // (cfsplit 3: no Ranges; a list's Split by tab may sit there)
        key('Escape');
        return;
      }
      var rp = rowsP(), labels = rp.map(function (r) { return r.querySelector('.pnb-hp-v').textContent; });
      var counts = rp.map(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, ''); }), total = counts.reduce(function (a, b) { return a + b; }, 0);
      R.chk.bkList = rp.length >= 4 && rp.length <= 9 && labels.every(function (l) { return l.indexOf('$') >= 0; }) && /^Under /.test(labels[0]) && / and over$/.test(labels[labels.length - 1])
        && labels.slice(1, -1).every(function (l) { return / to under /.test(l); }) && total === 300 && rp.every(function (r) { return r.querySelector('input').checked; });
      R.info.buckets = { labels: labels, counts: counts };
      // Values a click away, and back
      pnl.querySelector('[data-hp="mode-values"]').click();
      await sleep(100);
      R.chk.bkValues = rowsP().length > 20 && panelEl().querySelector('[data-hp="find"]').style.display !== 'none' && panelEl().querySelector('[data-hp="mode-values"]').getAttribute('aria-selected') === 'true';
      pnl.querySelector('[data-hp="mode-ranges"]').click();
      await sleep(100);
      // a span: the 2nd and 3rd ranges -> a low and a high bound; the rows within them
      rp = rowsP();
      rp.forEach(function (r, i) { var cb = r.querySelector('input'); if (cb.checked !== (i === 1 || i === 2)) cb.click(); });
      var apply = panelEl().querySelector('[data-hp="apply"]'), okApply = !apply.disabled;
      apply.click();
      await sleep(900);
      var sv = searchVal(), m = /^V_AMOUNT >= (\S+) and V_AMOUNT <= (\S+)$/.exec(sv), va = visAmounts();
      R.chk.bkApply = okApply && !!m && visRows() === counts[1] + counts[2] && va.length > 0
        && va.every(function (x) { return x !== null && x >= parseFloat(m[1]) && x <= parseFloat(m[2]); }) && !panelEl();
      R.info.apply = { search: sv, vis: visRows(), want: counts[1] + counts[2] };
      // reopened: Ranges, the two ticked, Clear offered
      pnl = await openFilter('V_AMOUNT');
      rp = rowsP();
      R.chk.bkReopen = !!pnl && pnl.querySelector('[data-hp="mode-ranges"]').getAttribute('aria-selected') === 'true'
        && rp.map(function (r) { return r.querySelector('input').checked; }).join() === rp.map(function (r, i) { return i === 1 || i === 2; }).join() && !!pnl.querySelector('[data-hp="clear"]');
      // a gap (the 2nd and 4th): Apply off, the note says so
      if (rp.length < 4) return;   // (2026-10-20, mutfix) fewer than four ranges (mutant k-step): the checks below need them - red, not a crash
      rp[2].querySelector('input').click();
      rp[3].querySelector('input').click();
      await sleep(50);
      R.chk.bkGap = panelEl().querySelector('[data-hp="apply"]').disabled && /unbroken/.test(panelEl().querySelector('[data-hp="note"]').textContent);
      // the lowest range alone: an open low end
      rp.forEach(function (r, i) { var cb = r.querySelector('input'); if (cb.checked !== (i === 0)) cb.click(); });
      panelEl().querySelector('[data-hp="apply"]').click();
      await sleep(900);
      var sv2 = searchVal(), hi = /^V_AMOUNT <= (\S+)$/.exec(sv2);
      R.chk.bkOpenEnd = !!hi && visRows() === counts[0] && visAmounts().every(function (x) { return x !== null && x <= parseFloat(hi[1]); });
      R.info.openEnd = { search: sv2, vis: visRows(), want: counts[0] };
      // Clear filter: the box empty, every row back
      pnl = await openFilter('V_AMOUNT');
      var cl = pnl && pnl.querySelector('[data-hp="clear"]');
      if (cl) cl.click();
      await sleep(900);
      R.chk.bkClear = !!cl && searchVal() === '' && visRows() === 300;
      // a text column: no Ranges
      pnl = await openFilter('V_NAME');
      R.chk.bkText = !!pnl && !pnl.querySelector('[data-hp="mode-ranges"]') && rowsP().length > 20;   // (cfsplit 3: no Ranges; a list's Split by tab may sit there)
      key('Escape');
      await sleep(100);
      // (round 19) a date column: by year or by month, the bounds ISO days, the rows within
      function iso(t) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(t).trim()); return m ? m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : null; }
      function visDates() { return visTrs().map(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1]; return r ? iso(r.V_DATE) : null; }); }
      pnl = await openFilter('V_DATE');
      var dmodes = pnl ? pnl.querySelectorAll('.pnb-hp-mode') : [], dmr = pnl && pnl.querySelector('[data-hp="mode-ranges"]');
      if (!dmr) { R.chk.dtModes = false; key('Escape'); return; }   // (the control: live has no date Ranges)
      dmr.click();
      await sleep(100);
      rp = rowsP();
      var dl = rp.map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }), dc = rp.map(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, ''); });
      R.chk.dtModes = dmodes.length === 2 && rp.length >= 2;
      R.chk.dtList = dl.every(function (l) { return /^(\d{4}|[A-Z][a-z]{2} \d{4})$/.test(l); }) && dc.reduce(function (a, b) { return a + b; }, 0) === 300 && dl.join() === dl.slice().join();
      R.info.dates = { labels: dl, counts: dc };
      // (round 20) the dates by fiscal year (July to June, named by the year it ends in) and by month
      function fyOf(d) { var y = +d.slice(0, 4), m = +d.slice(5, 7); return 'FY' + (m >= 7 ? y + 1 : y); }
      var wantFy = {};
      window.__rowsFixture.forEach(function (r) { var d = iso(r.V_DATE); if (d) wantFy[fyOf(d)] = (wantFy[fyOf(d)] || 0) + 1; });
      var ub = panelEl().querySelector('.pnb-hp-unit[data-unit="fy"]');
      if (ub) ub.click();
      await sleep(100);
      var fl = rowsP().map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }), fc = rowsP().map(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, ''); });
      var fyOk = fl.length === Object.keys(wantFy).length && fl.every(function (l, i) { return /^FY\d{4}$/.test(l) && wantFy[l] === fc[i]; });
      var mb = panelEl().querySelector('.pnb-hp-unit[data-unit="month"]');
      if (mb) mb.click();
      await sleep(100);
      var ml = rowsP().map(function (r) { return r.querySelector('.pnb-hp-v').textContent; });
      R.chk.dtUnits = !!ub && !!mb && fyOk && ub.getAttribute('aria-pressed') === 'false' && mb.getAttribute('aria-pressed') === 'true' && ml.every(function (l) { return /^[A-Z][a-z]{2} \d{4}$/.test(l); });
      R.info.fy = { labels: fl, counts: fc, want: wantFy };
      var yb = panelEl().querySelector('.pnb-hp-unit[data-unit="year"]');   // back to the yearly list the span below is picked from
      if (yb) yb.click();
      await sleep(100);
      rp = rowsP();
      dl = rp.map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }); dc = rp.map(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, ''); });
      var pick = rp.length >= 4 ? [1, 2] : [0];
      rp.forEach(function (r, i) { var cb = r.querySelector('input'); if (cb.checked !== (pick.indexOf(i) >= 0)) cb.click(); });
      panelEl().querySelector('[data-hp="apply"]').click();
      await sleep(900);
      var dsv = searchVal(), dm = pick.length === 2 ? /^V_DATE >= (\d{4}-\d{2}-\d{2}) and V_DATE <= (\d{4}-\d{2}-\d{2})$/.exec(dsv) : /^V_DATE <= (\d{4}-\d{2}-\d{2})$/.exec(dsv);
      var dwant = pick.reduce(function (a, i) { return a + dc[i]; }, 0), vd = visDates();
      var lo = dm ? (pick.length === 2 ? dm[1] : '0000') : null, hi = dm ? (pick.length === 2 ? dm[2] : dm[1]) : null;
      R.chk.dtApply = !!dm && visRows() === dwant && vd.length > 0 && vd.every(function (d) { return d !== null && d >= lo && d <= hi; });
      R.info.dapply = { search: dsv, vis: visRows(), want: dwant };
      pnl = await openFilter('V_DATE');
      var dcl = pnl && pnl.querySelector('[data-hp="clear"]');
      var reT = rowsP().map(function (r) { return r.querySelector('input').checked; }), reL = rowsP().map(function (r) { return r.querySelector('.pnb-hp-v').textContent; });
      var reTicked = reT.join() === rp.map(function (r, i) { return pick.indexOf(i) >= 0; }).join();
      var reBk = A().filterBuckets ? A().filterBuckets('V_DATE') : null;
      if (dcl) dcl.click();
      await sleep(900);
      R.chk.dtClear = !!dcl && reTicked && searchVal() === '' && visRows() === 300;
      R.info = Object.assign({ dclear: { reTicked: reTicked, ticks: reT, labels: reL, range: reBk && reBk.range, unit: reBk && reBk.unit, pick: pick } }, R.info);
    },
    mnum: async function () {
      // (round 20) the '#' column: a short menu on its heading and cells - sort, hide the row
      // numbers (Show column(s) offers them back), freeze, Fit all, Reset
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }); }
      function firstNum() { var tr = visTrs()[0]; return tr ? parseInt(tr.cells[0].textContent, 10) : NaN; }
      var th = document.querySelector('#tableHeader th[data-column="#"]');
      R.chk.numOpens = !!th && rclick(th) && !!menu() && menu().querySelector('.pnb-hm-name').textContent === '# (Row Number)' && !menu().querySelector('.pnb-hm-stats');
      var a = acts();
      R.chk.numItems = ['sortAsc', 'sortDesc', 'hide', 'freeze', 'show', 'width', 'rowHeight', 'clearPrefs'].every(function (x) { return a.indexOf(x) >= 0; })
        && ['move', 'options', 'copy', 'copyName', 'calc', 'groupBy', 'filter', 'fit', 'fitAll', 'resets', 'cellCopy', 'cellFilter'].every(function (x) { return a.indexOf(x) < 0; })
        && item('hide').querySelector('.pnb-hm-label').textContent === 'Hide the row numbers';
      R.info.numActs = a;
      sub('width');
      var nw = subActs();
      R.chk.numResets = ['fitAll', 'fitPage', 'resetWidths'].every(function (x) { return nw.indexOf(x) >= 0; }) && nw.indexOf('fit') < 0 && nw.indexOf('resetWidth') < 0 && !!item('clearPrefs');
      closeMenu();
      var n0 = firstNum();
      await choose(th, 'sortDesc');
      var sortedDesc = A().sortDir('#') === 'desc' && firstNum() === 300;
      await choose(th, 'sortClear');
      R.chk.numSort = n0 === 1 && sortedDesc && A().sortDir('#') === null && firstNum() === 1;
      await choose(th, 'hide');
      R.chk.numHide = th.style.display === 'none' && !A().layout().num.visible && /row numbers/.test(lastToast()) && /pnb-hm-undo/.test(lastToast());
      rclick(fth('V_NAME')); sub('show');
      R.chk.numShowItem = !!item('show-num') && /\d+ hidden/.test(item('show') ? item('show').querySelector('.pnb-hm-note').textContent : '');
      if (item('show-num')) item('show-num').click();
      await sleep(400);
      R.chk.numShown = R.chk.numHide && th.style.display !== 'none' && !!A().layout().num.visible;
      var td = visTrs()[0].cells[0];
      R.chk.numCell = rclick(td) && !!menu() && acts().indexOf('cellCopy') < 0 && acts().indexOf('cellFilter') < 0 && acts().indexOf('sortAsc') >= 0
        && menu().querySelector('.pnb-hm-name').textContent === '# (Row Number)';
      closeMenu();
    },
    mload: async function () {
      // (round 10, load perf) a context-less list of ids is found id by id: the same elements,
      // in document order, as the selector engine finds
      var fx = document.createElement('div');
      fx.innerHTML = '<div id="mlA" class="k"><span class="x">1</span><b class="x y">2</b></div>' +
        '<div id="mlB"><i class="x">3</i><p><span class="x">4</span></p></div><div id="mlC" class="k"></div>';
      document.body.appendChild(fx);
      function same(sel) {
        var a = $(sel).toArray(), b = Array.prototype.slice.call(document.querySelectorAll(sel));
        return a.length === b.length && a.every(function (e, i) { return e === b[i]; });
      }
      function hits() { return jQuery.fn.init.fastHits || 0; }
      var fastSels = ['#mlA, #mlB', '#mlB, #mlA', '#mlA, #mlNope, #mlC', '#mlA .x, #mlB .x', '#mlA > .x, #mlB > .x',
        '#mlB .x, #mlA, #mlA .y', '#mlA,#mlB,#mlC', '#mlA, #mlA'];
      var h0 = hits(), ok = fastSels.map(same);
      R.chk.idSame = ok.every(Boolean);
      R.chk.idFast = hits() - h0 === fastSels.length;
      // what the native engine cannot read (jQuery's own pseudos) or another shape: the usual road
      var slowSels = ['#mlA .x:visible, #mlB', '#mlA .x:first, #mlB', '#mlA :not(.y), #mlB', '.k, #mlB', '#mlA ~ div, #mlC'];
      var h1 = hits();
      var slowOk = [$('#mlA .x:visible, #mlB').length === 3, $('#mlA .x:first, #mlB').length === 2,
        same('#mlA :not(.y), #mlB'), same('.k, #mlB'), same('#mlA ~ div, #mlC')];
      R.chk.idFallback = slowOk.every(Boolean) && hits() === h1;
      document.getElementById('mlB').remove();
      R.chk.idDynamic = $('#mlA, #mlB').length === 1 && $('#mlA, #mlB')[0] === document.getElementById('mlA');
      R.info.idlist = { same: ok, slow: slowOk, fast: hits() - h0 };
      fx.remove();
      // the editor's refresh after a run waits until a hidden editor is shown
      // (the harness's SQL editor, put in a box of its own, hidden)
      var cmEl = Array.prototype.filter.call(document.querySelectorAll('.CodeMirror'), function (e) { return e.CodeMirror && e.CodeMirror.getTextArea().id === 'sqlQuery'; })[0];
      var cm = cmEl && cmEl.CodeMirror;
      R.chk.edExists = !!cm;
      if (!cm) return;
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;top:0;left:0;width:400px;height:120px;z-index:99999;display:none';
      document.body.appendChild(box);   // (out of the harness's hidden form)
      box.appendChild(cmEl);
      var n = 0, orig = cm.refresh;
      cm.refresh = function () { n++; return orig.apply(this, arguments); };
      async function rerun() {
        var q0 = window.__queryDone;
        document.getElementById('executeQuery').click();
        await until(function () { return window.__queryDone > q0; }, 30000);
        await sleep(400);
      }
      await rerun();
      var nHidden = n;
      R.chk.edHiddenSkip = nHidden === 0;
      await rerun();
      var nHidden2 = n;
      box.style.display = '';
      await sleep(400);
      var nShown = n;
      R.chk.edShownRefresh = nShown - nHidden2 === 1;
      await rerun();
      var nNow = n;
      R.chk.edShownNow = nNow - nShown === 1;
      // hidden for a run (a wait), then shown off the screen for the next: that run refreshes
      // it and the wait is dropped - coming on screen later does not refresh it again
      box.style.display = 'none';
      await rerun();
      box.style.top = '5000px';
      box.style.display = '';
      await rerun();
      var nOff = n;
      box.style.top = '0px';
      await sleep(400);
      R.chk.edShownOnce = nOff - nNow === 1 && n === nOff;
      R.info.ed = { hidden: nHidden, hidden2: nHidden2, shown: nShown, now: nNow, off: nOff, after: n };
    },
    mrerun: async function () {
      // (perf) the report's query run again on a big report (mperf's fixture: ?scn=mrerun uses it
      // too), profiled under PNB_PROFILE: the teardown of the old table and the build of the new
      window.__PERF_READY = true;
      await until(function () { return window.__PERF_GO; }, 120000);
      var q0 = window.__queryDone, h0 = window.__HC_HIDES || 0, t0 = performance.now();
      document.getElementById('executeQuery').click();
      await until(function () { return window.__queryDone > q0 && (window.__HC_HIDES || 0) > h0; }, 120000);
      var t1 = performance.now();
      await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 0); }); });
      R.info.perf = { rerun: Math.round(t1 - t0), toFrame: Math.round(performance.now() - t0), rows: document.querySelectorAll('#resultsTable tbody tr').length };
      R.chk.done = document.querySelectorAll('#resultsTable tbody tr').length > 1000;
    },
    // (2026-10-20, grpauto) a grouping that names no layout takes one from its size: up to 8
    // groups at the top level Stacked, more List - decided once, at the click; a chosen
    // layout sticks until the grouping ends. (The grouping list module is loaded: mauto*.)
    mauto: async function () {
      var rows = window.__rowsFixture, cnt = {};
      rows.forEach(function (r) { cnt[r.V_NAME] = (cnt[r.V_NAME] || 0) + 1; });
      var names = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || (a < b ? -1 : 1); });
      // 1. few groups (V_STATUS: 3) from the header menu: Stacked
      await choose(fth('V_STATUS'), 'groupBy');
      var ok1 = await groupedBy('V_STATUS', 3);
      await sleep(300);
      R.chk.autoFew = ok1 && L() === 'stacked' && !glOn();
      // 2. ungrouped, the same column again groups (the old guard read a variable an ungroup leaves behind)
      await flat();
      await choose(fth('V_STATUS'), 'groupBy');
      R.chk.sameAgain = await groupedBy('V_STATUS', 3);
      await flat();
      // 3. many groups (V_NAME): List, the List layer on, and the notice saying so
      try { localStorage.removeItem('penumbra_grpauto_tip'); } catch (e) { }
      window.__toasts.length = 0;
      await choose(fth('V_NAME'), 'groupBy');
      var ok3 = await groupedBy('V_NAME', names.length);
      await sleep(500);
      R.chk.autoMany = ok3 && names.length > 8 && L() === 'list' && glOn();
      function tips() { return window.__toasts.filter(function (t) { return t.indexOf('groups, so they are listed on the left') >= 0; }); }
      var t1 = tips();
      R.chk.tipShown = t1.length === 1 && t1[0].indexOf(names.length.toLocaleString() + ' groups') >= 0 && localStorage.getItem('penumbra_grpauto_tip') === '1';
      // 4. no one chose List: a one-click regroup decides again (V_STATUS: Stacked)
      var wasList = L() === 'list';
      var okr = await oneClick('V_STATUS', 3);
      R.chk.redecides = wasList && okr && L() === 'stacked' && !glOn();
      // ...and many again: List, without a second notice
      var okm = await oneClick('V_NAME', names.length);
      await sleep(300);
      R.chk.tipOnce = okm && L() === 'list' && glOn() && tips().length === 1;
      // 5. a layout chosen from the group menu sticks through a one-click regroup...
      await oneClick('V_STATUS', 3);
      var sw = !!bandEl('Open') && await choose(bandEl('Open'), 'gList');
      await sleep(300);
      var listed = sw && L() === 'list' && glOn();
      var okc = await oneClick('H_GROUP', 6);
      R.chk.chosenSticks = listed && okc && L() === 'list' && glOn();
      // ...until the grouping is removed: grouped again from the dialog (its Layout left alone - a
      // one-click grouping from flat decides anyway), a one-click regroup decides again
      await flat();
      $('#groupTableBtn').trigger('click'); await sleep(400);
      $('#confirmGroupingBtn').trigger('click');
      var okd = await groupedBy('H_GROUP', 6); await sleep(300);
      // (H_CODE, not V_NAME: on live the next step's V_NAME grouping, right after an ungroup of
      // V_NAME, would meet the old "already grouped by it" bug and keep the guard below from guarding)
      var codes = {}; rows.forEach(function (r) { codes[r.H_CODE] = 1; });
      var oku = await oneClick('H_CODE', Object.keys(codes).length);
      R.chk.ungroupResets = R.chk.chosenSticks && okd && oku && Object.keys(codes).length > 8 && L() === 'list' && glOn();
      $('#groupingLightbox').hide();
      await flat();
      // (2026-11-15, drift) removeGrouping() drops group-mode-active at once but empties the grouped container 50 ms later; a search
      // sent in that gap is a GROUPED search, and since ce48caa (2026-11-13, grpsrch) a grouped search under another flat search
      // draws the groups whole again (121 built, 112 hidden) - so wait for the container to go before the next search
      async function flatDone() { await flat(); return await until(function () { return !$('#groupedResultsContainer').is(':visible'); }, 15000); }
      // 6. what is DRAWN decides: the filter leaves 8 names - Stacked; 9 - List
      function only(n) { return 'V_NAME = /^(?:' + names.slice(0, n).join('|') + ')$/'; }
      function rowsOf(n) { return names.slice(0, n).reduce(function (s, k) { return s + cnt[k]; }, 0); }
      function flatShown() { return document.querySelectorAll('#resultsTable tbody tr:not(.search-hidden)').length; }
      snipAction('search', only(8));
      await until(function () { return flatShown() === rowsOf(8); }, 10000);
      var ok8 = await oneClick('V_NAME', 8);
      R.chk.boundary8 = ok8 && L() === 'stacked';
      await flatDone();
      snipAction('search', only(9));
      await until(function () { return flatShown() === rowsOf(9); }, 10000);
      var ok9 = await oneClick('V_NAME', 9);
      R.chk.boundary9 = ok9 && L() === 'list';
      // ...decided once: the filter narrowed to 8 groups while grouped does not switch it back
      // (the grouped search only hides groups: one filtered out before grouping is never built)
      snipAction('search', only(8));
      await until(function () { return topKeys().length === 8; }, 10000);
      await sleep(400);
      R.chk.filterNoFlip = ok9 && topKeys().length === 8 && L() === 'list';
      await flatDone();
      snipAction('search', '');
      await until(function () { return flatShown() === 300; }, 10000);
      // 7. a limit left in the form (a cancelled dialog, a grouping since removed) is not applied
      $('#groupLimitN').val('2'); $('#groupLimitOther').prop('checked', true);
      var oks = await oneClick('H_GROUP', 6);
      R.chk.staleForm = oks && topKeys().length === 6 && !document.querySelector('#groupedResultsContainer > .group-wrapper[data-group-other]');
      R.info.auto = { names: names.length, L: L(), tops: topKeys().length, levels: levelsNow(), tips: tips().length, ok: [ok1, ok3, okr, okm, sw, okc, oku, ok8, ok9, oks] };
    },
    // (2026-10-20, grpauto) the dialog and the snippet triggers: what counts as a choice
    mauto2: async function () {
      var seen = {}; window.__rowsFixture.forEach(function (r) { seen[r.V_NAME] = 1; });
      var nN = Object.keys(seen).length;
      // 1. a dialog Apply that leaves the Layout radio alone chooses nothing: the count still decides
      await choose(fth('V_NAME'), 'groupBy');
      await groupedBy('V_NAME', nN); await sleep(300);
      var wasList = L() === 'list';
      $('#groupTableBtn').trigger('click'); await sleep(400);
      $('#confirmGroupingBtn').trigger('click'); await sleep(900);
      var okd = await oneClick('H_GROUP', 6);
      R.chk.dialogKeepsAuto = wasList && okd && L() === 'stacked';
      $('#groupingLightbox').hide();
      // 2. ...a pick on the radio is a choice, even of the layout already on screen
      await oneClick('V_NAME', nN);
      var wasList2 = L() === 'list';
      $('#groupTableBtn').trigger('click'); await sleep(400);
      var rS = document.querySelector('#groupLayoutRow input[value="stacked"]'), rL = document.querySelector('#groupLayoutRow input[value="list"]');
      if (rS) rS.click();
      if (rL) rL.click();
      $('#confirmGroupingBtn').trigger('click'); await sleep(900);
      var okp = await oneClick('H_GROUP', 6);
      R.chk.radioPickSticks = wasList2 && okp && L() === 'list';
      $('#groupingLightbox').hide();
      await flat();
      // 3. a snippet's bare group_by names no layout: the layout on screen stays (Stacked from flat)
      snipAction('trigger', 'group_by|V_NAME');
      var okt = await groupedBy('V_NAME', nN); await sleep(300);
      R.chk.triggerBare = okt && L() === 'stacked';
      await flat();
      // 4. a trigger naming the layout on screen makes it a choice: a one-click regroup keeps it
      await oneClick('V_NAME', nN);
      var wasAuto = L() === 'list';
      snipAction('trigger', 'group_by|V_NAME|layout=list');
      await sleep(900);
      var okn = await oneClick('H_GROUP', 6);
      R.chk.triggerNamedSticks = wasAuto && okn && L() === 'list';
      // 5. (sweep) a radio picked in a dialog closed without Apply is not a later trigger's choice
      await flat();
      $('#groupTableBtn').trigger('click'); await sleep(400);
      var rL2 = document.querySelector('#groupLayoutRow input[value="list"]');
      if (rL2) rL2.click();
      $('#groupingLightbox').hide();
      snipAction('trigger', 'group_by|V_STATUS');
      var okc2 = await groupedBy('V_STATUS', 3); await sleep(300);
      var okc3 = await oneClick('V_NAME', nN);
      R.chk.cancelledPick = !!rL2 && okc2 && okc3 && L() === 'list';
      // 6. (sweep) a window too narrow for List: the count says List, the reader sees Stacked - Stacked is kept
      await flat();
      // (innerWidth is the window's OWN property: deleting the stand-in leaves none at all - put the real one back)
      var iw0 = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      Object.defineProperty(window, 'innerWidth', { configurable: true, get: function () { return 800; } });
      var okw = await oneClick('V_NAME', nN);
      R.chk.narrowStacked = okw && L() === 'stacked' && !glOn();
      if (iw0) { Object.defineProperty(window, 'innerWidth', iw0); } else { delete window.innerWidth; }
      // 7. (sweep 2) a layout set without a pick (a preset, a restore - here the field, then Apply):
      // List is a choice, the default Stacked is not, as a saved view's layout reads
      await flat();
      var okv = await oneClick('V_NAME', nN);
      var wasL = L() === 'list';
      $('#groupLayout').val('stacked');
      $('#confirmGroupingBtn').trigger('click');
      await sleep(700);
      var wasS = L() === 'stacked';
      var codes = {}; window.__rowsFixture.forEach(function (r) { codes[r.H_CODE] = 1; });
      var okk = await oneClick('H_CODE', Object.keys(codes).length);
      R.chk.implicitStacked = okv && wasL && wasS && okk && L() === 'list';
      R.info.auto2 = { L: L(), chosen: !!GM() && GM().chosen(), ok: [wasList, okd, wasList2, okp, okt, wasAuto, okn, okc2, okc3, okw, okv, wasL, wasS, okk], w: window.innerWidth };
    },
    // (2026-10-20, grpmenu) a group's own menu on its band, Stacked (g*: grouped by H_GROUP, every level open)
    ggmenu: async function () {
      var G = GM();
      var hd = bandEl('North');
      R.chk.gmOpens = !!hd && rclick(hd) && !!menu();
      var nm = menu() && menu().querySelector('.pnb-hm-name'), st = menu() && menu().querySelector('.pnb-hm-stats');
      R.chk.gmTitle = !!nm && nm.textContent === 'North' && !!st && st.textContent === 'H_GROUP';
      var a = acts();
      R.chk.gmItems = ['gToggle', 'gOnly', 'gHide', 'gCopyName', 'gBy', 'gAdd', 'gSort', 'gConfigure', 'gUngroup', 'gList', 'gExpandAll', 'gCollapseAll'].every(function (x) { return a.indexOf(x) >= 0; })
        && a.indexOf('gRemoveLevel') < 0 && a.indexOf('gStacked') < 0 && !!item('gBy') && item('gBy').textContent.indexOf('Group by') >= 0;
      R.chk.gmMarked = !!hd && getComputedStyle(hd).outlineStyle === 'solid';
      R.info.gmActs = a;
      closeMenu();
      R.chk.gmUnmarked = R.chk.gmMarked && !hd.classList.contains('pnb-hm-for');
      // open / close the group
      var w = gw('North');
      await choose(bandEl('North'), 'gToggle');
      R.chk.gmToggle = !!w && !w.classList.contains('open');
      await choose(bandEl('North'), 'gToggle');
      R.chk.gmToggleBack = R.chk.gmToggle && w.classList.contains('open');
      // copy its name
      await choose(bandEl('East'), 'gCopyName');
      await sleep(100);
      R.chk.gmCopy = window.__clip[window.__clip.length - 1] === 'East';
      // show only this group: its condition in the filter box, the others gone
      await choose(bandEl('North'), 'gOnly');
      await until(function () { return topKeys().length === 1; }, 10000);
      R.chk.gmOnly = searchVal().indexOf('H_GROUP = /^(?:North)$/') >= 0 && topKeys().join() === 'North';
      // ...in place of the column's values already in the box
      snipAction('search', 'H_GROUP = /^(?:North|South)$/');
      await until(function () { return topKeys().length === 2; }, 10000);
      await choose(bandEl('South'), 'gOnly');
      await until(function () { return topKeys().length === 1; }, 10000);
      R.chk.gmOnlyReplaces = topKeys().join() === 'South' && searchVal().indexOf('North') < 0;
      // ...and [Blank], the empty value
      snipAction('search', '');
      await until(function () { return topKeys().length === 6; }, 10000);
      await choose(bandEl('[Blank]'), 'gOnly');
      await until(function () { return topKeys().length === 1; }, 10000);
      R.chk.gmOnlyBlank = topKeys().join() === '[Blank]' && searchVal().indexOf('H_GROUP = /^(?:)$/') >= 0;
      snipAction('search', '');
      await until(function () { return topKeys().length === 6; }, 10000);
      // hide it: the band's x
      await choose(bandEl('South'), 'gHide');
      await until(function () { return topKeys().indexOf('South') < 0; }, 10000);
      R.chk.gmHide = topKeys().length === 5 && topKeys().indexOf('South') < 0 && /H_GROUP != ["']South["']/.test(searchVal());
      snipAction('search', '');
      await until(function () { return topKeys().length === 6; }, 10000);
      // sort the groups: most items first; the order in force is the grouping's
      function size(k) { var x = gw(k); return x ? x.querySelectorAll('tbody tr:not(.search-hidden)').length : -1; }
      await chooseIn(bandEl('North'), 'gSort', 'gsort-count-desc');
      var ks = topKeys(), sz = ks.map(size), i0 = (G && gw(ks[0])) ? G.info(gw(ks[0])) : null;
      R.chk.gmSort = ks.length === 6 && sz.every(function (s, i) { return i === 0 || sz[i - 1] >= s; }) && !!i0 && i0.sort.key === 'count' && i0.sort.dir === 'desc';
      // the list ticks the order in force; the summary orders only with a summary
      rclick(bandEl('North')); sub('gSort');
      var on = document.querySelector('.pnb-hm-sub [data-act="gsort-count-desc"]');
      R.chk.gmSortList = subActs().join() === 'gsort-label-asc,gsort-label-desc,gsort-count-asc,gsort-count-desc' && !!on && on.getAttribute('aria-checked') === 'true';
      closeMenu();
      // with a summary, the All groups bar stays AFTER the groups (the in-place sort sent it to the top)
      snipAction('trigger', 'group_by|H_GROUP|H_AMT|sum');
      await until(function () { return !!document.querySelector('#groupedResultsContainer > .group-grand-total') && tops().length === 6; }, 15000);
      await sleep(400);
      await chooseIn(bandEl('North'), 'gSort', 'gsort-label-desc');
      var gc = document.getElementById('groupedResultsContainer'), bar = gc.querySelector(':scope > .group-grand-total');
      R.chk.gmBarLast = !!bar && gc.lastElementChild === bar && topKeys()[0] === 'West';
      rclick(bandEl('North')); sub('gSort');
      R.chk.gmSortSumm = subActs().indexOf('gsort-summary-desc') >= 0 && subActs().indexOf('gsort-summary-asc') >= 0;
      closeMenu();
      // (Other) stays last whatever the order
      $('#groupTableBtn').trigger('click'); await sleep(300);
      $('#groupLimitN').val('2'); $('#groupLimitOther').prop('checked', true);
      $('#confirmGroupingBtn').trigger('click');
      await until(function () { return !!document.querySelector('#groupedResultsContainer > .group-wrapper[data-group-other]') && tops().length === 3; }, 15000);
      await sleep(300);
      var fh = tops()[0] && tops()[0].querySelector(':scope > .group-header');
      if (fh) await chooseIn(fh, 'gSort', 'gsort-label-asc');
      // (the render draws (Other) last too: the check needs the sort to have run - label A-Z puts "(" first)
      var tw = tops(), io = (G && tw[0]) ? G.info(tw[0]) : null;
      R.chk.gmOtherLast = tw.length === 3 && tw[2].hasAttribute('data-group-other') && !!io && io.sort.key === 'label' && io.sort.dir === 'asc'
        && tw[0].getAttribute('data-group-key').localeCompare(tw[1].getAttribute('data-group-key')) < 0;
      R.info.other = tw.map(function (x) { return x.getAttribute('data-group-key'); });
      $('#groupTableBtn').trigger('click'); await sleep(300);
      $('#groupLimitN').val('');
      $('#confirmGroupingBtn').trigger('click');
      await until(function () { return tops().length === 6; }, 15000);
      $('#groupingLightbox').hide();
      await sleep(300);
      // Group by > another shown column for this level; its notice's Undo puts the grouping back
      window.__toasts.length = 0;
      rclick(bandEl('North')); sub('gBy');
      var by = subActs();
      R.chk.gmByList = by.indexOf('gby:V_STATUS') >= 0 && by.indexOf('gby:V_NAME') >= 0 && by.indexOf('gby:H_GROUP') < 0 && by.indexOf('gby-other') >= 0;
      R.info.byList = by;
      closeMenu();
      await chooseIn(bandEl('North'), 'gBy', 'gby:V_STATUS');
      var okb = await groupedBy('V_STATUS', 3);
      await sleep(300);
      var ub = undoBtn(/Grouped by V_STATUS/);
      R.chk.gmGroupBy = okb && !!ub && !!G && !!tops()[0] && G.info(tops()[0]).summary === true;
      // the column grouped by now is ticked in the list
      rclick(bandEl('Open')); sub('gBy');
      var tick = document.querySelector('.pnb-hm-sub [data-act="gby:V_STATUS"]');
      R.chk.gmTick = !!tick && tick.getAttribute('aria-checked') === 'true';
      closeMenu();
      if (ub) ub.click();
      R.chk.gmUndo = R.chk.gmGroupBy && (await groupedBy('H_GROUP', 6));
      if (!R.chk.gmUndo && grouped() && A() && A().groupingColumn() !== 'H_GROUP') await oneClick('H_GROUP', 6);   // (a broken Undo must not kill the rest)
      await sleep(300);
      // Add a level below: nested; the inner band's menu names its level
      await chooseIn(bandEl('North'), 'gAdd', 'gadd:V_STATUS');
      await until(function () { return levelsNow() === 'H_GROUP,V_STATUS'; }, 15000);
      await sleep(400);
      function inner() { var o = gw('North'); return o ? o.querySelector('.group-wrapper[data-group-depth="1"] > .group-header') : null; }
      R.chk.gmAdd = levelsNow() === 'H_GROUP,V_STATUS' && !!inner() && !!undoBtn(/Added a V_STATUS level/);
      var ia = [];
      if (inner() && rclick(inner())) {
        ia = acts();
        var st2 = menu().querySelector('.pnb-hm-stats');
        R.chk.gmLevelMenu = !!st2 && st2.textContent === 'V_STATUS, level 2 of 2' && ia.indexOf('gRemoveLevel') >= 0 && ia.indexOf('gAdd') >= 0
          && item('gBy').textContent.indexOf('Group this level by') >= 0 && ia.indexOf('gHide') < 0;
        sub('gAdd');
        R.chk.gmAddUsed = subActs().indexOf('gadd:V_STATUS') < 0 && subActs().indexOf('gadd:V_NAME') >= 0;
        closeMenu();
      }
      R.info.levelActs = ia;
      // Remove this level (the inner one): one level again; its Undo puts the level back
      await choose(inner(), 'gRemoveLevel');
      await until(function () { return levelsNow() === 'H_GROUP'; }, 15000);
      var ur = undoBtn(/Removed the V_STATUS level/);
      R.chk.gmRemoveLevel = levelsNow() === 'H_GROUP' && !!ur;
      if (ur) ur.click();
      await until(function () { return levelsNow() === 'H_GROUP,V_STATUS'; }, 15000);
      R.chk.gmRemoveUndo = R.chk.gmRemoveLevel && levelsNow() === 'H_GROUP,V_STATUS';
      await sleep(300);
      if (inner()) await choose(inner(), 'gRemoveLevel');
      await until(function () { return levelsNow() === 'H_GROUP'; }, 15000);
      await sleep(300);
      // a column whose every row differs asks first; No: nothing changes, and no notice offers an Undo
      var asked = [];
      window.confirm = function (m) { asked.push(String(m)); return false; };
      window.__toasts.length = 0;
      await chooseIn(bandEl('North'), 'gBy', 'gby:V_ID');
      await sleep(600);
      R.chk.gmUniqueNo = asked.length === 1 && /different V_ID/.test(asked[0]) && !!A() && A().groupingColumn() === 'H_GROUP' && !window.__toasts.some(function (t) { return t.indexOf('Grouped by') >= 0; });
      R.info.asked = asked.slice();
      window.confirm = function () { return true; };
      // every group closed, from the menu (open first: a regroup may have left them closed)
      $('#expandAllGroups').trigger('click');
      await sleep(250);
      var anyOpen = tops().some(function (x) { return x.classList.contains('open'); });
      await choose(bandEl('North'), 'gCollapseAll');
      R.chk.gmCollapseAll = anyOpen && tops().length === 6 && tops().every(function (x) { return !x.classList.contains('open'); });
      // from the keyboard: the band's name focused, Shift+F10 - under the band, the first item focused; Escape - back
      var bN = bandEl('North'), nmEl = bN ? bN.querySelector('.group-name') : null;
      if (nmEl) { nmEl.focus(); rclick(nmEl, true); }
      var m2 = menu(), br = bN ? bN.getBoundingClientRect() : null, mr = m2 ? m2.getBoundingClientRect() : null;
      // (2026-11-06, cind) under the band - or, where the menu (taller since the Fit all items) would run past the window's
      // foot, pushed up to it (place(): 4px from the bottom)
      var under = !!mr && !!br && Math.abs(mr.top - br.bottom) <= 2, clamped = !!mr && !!br && br.bottom + mr.height > window.innerHeight - 4 && Math.abs(mr.bottom - (window.innerHeight - 4)) <= 2;
      R.chk.gmKbd = !!mr && !!br && (under || clamped) && Math.abs(mr.left - br.left) <= 2 && document.activeElement === m2.querySelector('.pnb-hm-item');
      R.info.kbd = { band: br && [br.left, br.bottom], menu: mr && [mr.left, mr.top] };
      keyOn('Escape');
      R.chk.gmKbdBack = R.chk.gmKbd && !menu() && document.activeElement === nmEl;
      // a second right-click on the band (another part of it) is the browser's menu
      var cntEl = bN ? bN.querySelector('.group-count') : null;
      var o1 = !!nmEl && rclick(nmEl) && !!menu();
      var second = true;
      if (cntEl) { rdown(cntEl); second = rclick(cntEl); }
      R.chk.gmNativeSecond = o1 && !second && !menu();
      closeMenu();
      // every group open again
      await choose(bandEl('North'), 'gExpandAll');
      R.chk.gmExpandAll = R.chk.gmCollapseAll && tops().every(function (x) { return x.classList.contains('open'); });
      // a viewer kept from grouping: the group's items and the view, nothing that regroups - and no
      // regrouping from a column's header either
      document.body.classList.add('restrict-grouping');
      rclick(bandEl('North'));
      var ra = acts();
      R.chk.gmRestricted = !!menu() && ra.indexOf('gBy') < 0 && ra.indexOf('gAdd') < 0 && ra.indexOf('gSort') < 0 && ra.indexOf('gConfigure') < 0 && ra.indexOf('gUngroup') < 0
        && ra.indexOf('gOnly') >= 0 && ra.indexOf('gList') >= 0;
      closeMenu();
      rclick(gth('V_NAME'));
      var ha = acts();
      R.chk.gmHdrRestricted = !!menu() && ha.indexOf('groupBy') < 0 && ha.indexOf('ungroup') < 0 && ha.indexOf('sortAsc') >= 0;
      closeMenu();
      document.body.classList.remove('restrict-grouping');
      // the comparison class over a grouped view that is no comparison (no #snapshotComparisonContainer) and the All groups
      // bar keep the browser's menu (guards); a real comparison's bands open its own menu (2026-10-22: the cmpmenu suite)
      document.body.classList.add('snapshot-comparison-active');
      R.chk.gmCompareNative = !rclick(bandEl('North')) && !menu();
      document.body.classList.remove('snapshot-comparison-active');
      var gt = document.querySelector('#groupedResultsContainer > .group-grand-total > .group-header');
      R.chk.gmTotalNative = !!gt && !rclick(gt) && !menu();
      closeMenu();
      // the dialog; no grouping
      await choose(bandEl('North'), 'gConfigure');
      await sleep(400);
      R.chk.gmConfigure = $('#groupingLightbox').is(':visible');
      $('#groupingLightbox').hide();
      await choose(bandEl('North'), 'gUngroup');
      R.chk.gmUngroup = await until(function () { return !grouped(); }, 15000);
      // (sweep 2) a regroup's Undo after its grouping has gone does nothing (it regrouped the flat table)
      var okg = await oneClick('H_GROUP', 6);
      window.__toasts.length = 0;
      if (bandEl('North')) await chooseIn(bandEl('North'), 'gBy', 'gby:V_STATUS');
      var okv2 = await groupedBy('V_STATUS', 3);
      var ub2 = undoBtn(/Grouped by V_STATUS/);
      await flat();
      if (ub2) ub2.click();
      await sleep(1500);
      R.chk.gmUndoStale = okg && okv2 && !!ub2 && !grouped();
    },
    // (2026-10-20, grpsweep 2) a group of a formatted column: V_DATE shown as a year (the saved report's
    // format) holds many days - Show only this group keeps every one of them (it kept the first day's)
    ggfmt: async function () {
      var years = {};
      window.__rowsFixture.forEach(function (r) { var y = String(r.V_DATE).split('/')[2]; years[y] = (years[y] || 0) + 1; });
      var ny = Object.keys(years).length, y0 = Object.keys(years).sort(function (a, b) { return years[b] - years[a]; })[0];
      var ok = await oneClick('V_DATE', ny);
      var shown = topKeys();
      if (bandEl(y0)) await choose(bandEl(y0), 'gOnly');
      await until(function () { return topKeys().length === 1; }, 10000);
      await sleep(300);
      var w = gw(y0), n = w ? w.querySelectorAll('tbody tr:not(.search-hidden)').length : -1;
      R.chk.fmtOnlyAll = ok && shown.indexOf(y0) >= 0 && topKeys().join() === y0 && n === years[y0];
      R.info.fmt = { ok: ok, shown: shown, y0: y0, want: years[y0], got: n, search: searchVal().slice(0, 160) };
    },
    // (2026-10-20, grpsweep 2) a report saved grouped as List by a column the query no longer has: it opens
    // flat with the List choice left behind - a one-click grouping is the count's and clears it, so the
    // group menu's regroup decides again (it kept Stacked)
    mautostale: async function () {
      var flatAtLoad = !grouped();
      await choose(fth('V_STATUS'), 'groupBy');
      var ok1 = await groupedBy('V_STATUS', 3); await sleep(300);
      var wasS = L() === 'stacked';
      var seen = {}; window.__rowsFixture.forEach(function (r) { seen[r.V_NAME] = 1; });
      var nN = Object.keys(seen).length;
      if (bandEl('Open')) await chooseIn(bandEl('Open'), 'gBy', 'gby:V_NAME');
      var ok2 = await groupedBy('V_NAME', nN); await sleep(400);
      R.chk.staleChoice = flatAtLoad && ok1 && wasS && ok2 && L() === 'list' && glOn();
      R.info.stale = { flatAtLoad: flatAtLoad, ok1: ok1, wasS: wasS, ok2: ok2, L: L(), chosen: !!GM() && GM().chosen() };
    },
    // (2026-10-20, grpmenu) the List layout: switched from a band, a row's menu, back from a row
    gglist: async function () {
      $('#collapseAllGroups').trigger('click');
      await sleep(250);
      await choose(bandEl('South'), 'gList');
      await sleep(400);
      var GLs = window.Penumbra.groupList ? window.Penumbra.groupList.state() : {};
      R.chk.glSwitch = glOn() && L() === 'list' && GLs.selPath === 'South' && !!GM() && GM().chosen() === true;
      var row = listRow('East');
      R.chk.glRowOpens = !!row && rclick(row) && !!menu() && menu().querySelector('.pnb-hm-name').textContent === 'East';
      var a = acts();
      R.chk.glRowItems = R.chk.glRowOpens && a.indexOf('gToggle') < 0 && a.indexOf('gStacked') >= 0 && a.indexOf('gList') < 0 && a.indexOf('gExpandAll') < 0
        && a.indexOf('gOnly') >= 0 && a.indexOf('gBy') >= 0;
      R.chk.glRowMarked = !!row && row.classList.contains('pnb-hm-for');
      R.info.rowActs = a;
      closeMenu();
      // the selected band opens it too
      var sb = document.querySelector('#groupedResultsContainer .group-wrapper.pnb-gl-sel > .group-header');
      R.chk.glBandOpens = !!sb && rclick(sb) && !!menu() && menu().querySelector('.pnb-hm-name').textContent === 'South';
      closeMenu();
      // the list focused (the keyboard's way in): Shift+F10 opens the active row's menu; Escape - back to the list
      var lst = document.getElementById('pnbGroupList');
      if (lst) lst.focus();
      var actRow = lst ? lst.querySelector('.pnb-gl-item.is-active') : null, actName = actRow ? actRow.querySelector('.pnb-gl-name').textContent : null;
      R.chk.glKbd = !!lst && !!actName && rclick(lst, true) && !!menu() && menu().querySelector('.pnb-hm-name').textContent === actName;
      keyOn('Escape');
      R.chk.glKbdBack = R.chk.glKbd && !menu() && document.activeElement === lst;
      // (sweep 2) a row's notes in List: its group is selected first, so the notes card has a drawn button to
      // sit by (it opened invisible). A stand-in note button records whether it was drawn when clicked.
      var cw = gw('Central'), drawnAtClick = null;
      if (cw) {
        var fake = document.createElement('button');
        fake.type = 'button'; fake.className = 'journal-pvnote-btn'; fake.setAttribute('data-count', '');
        fake.addEventListener('click', function (ev) { ev.stopPropagation(); drawnAtClick = fake.getClientRects().length > 0; });
        cw.querySelector(':scope > .group-header').appendChild(fake);
      }
      var cr = listRow('Central');
      if (cr) await choose(cr, 'gNote');
      R.chk.glNoteDrawn = drawnAtClick === true;
      R.info.note = { drawn: drawnAtClick, sel: window.Penumbra.groupList ? window.Penumbra.groupList.state().selPath : null };
      // (sweep 2) from the keyboard, Switch to Stacked view: the focus goes to that group's band (the list it
      // was in is gone; it fell to the page)
      if (lst && document.contains(lst)) lst.focus();
      var act2 = (lst && document.contains(lst)) ? lst.querySelector('.pnb-gl-item.is-active') : null, act2Name = act2 ? act2.querySelector('.pnb-gl-name').textContent : null;
      if (act2Name && rclick(lst, true)) {
        for (var kk = 0; kk < 20 && document.activeElement && document.activeElement.getAttribute('data-act') !== 'gStacked'; kk++) keyOn('ArrowDown');
        keyOn('Enter');
      }
      await sleep(600);
      var aw = act2Name ? gw(act2Name) : null, fnm = aw ? aw.querySelector(':scope > .group-header .group-name') : null;
      R.chk.glKbdStackFocus = !!act2Name && !glOn() && L() === 'stacked' && !!fnm && document.activeElement === fnm;
      R.info.kbdFocus = { act: act2Name, focus: document.activeElement ? (document.activeElement.className || document.activeElement.tagName) : null };
      // back to List for a row's own switch below
      if (bandEl('South')) await choose(bandEl('South'), 'gList');
      await sleep(400);
      // Switch to Stacked view from a row: Stacked, that group opened (the others as they were)
      var er = listRow('East');
      if (er) await choose(er, 'gStacked');
      await sleep(400);
      var ew = gw('East'), nw = gw('North');
      R.chk.glToStacked = !glOn() && L() === 'stacked' && !!ew && ew.classList.contains('open') && !!nw && !nw.classList.contains('open');
      R.info.gl = { L: L(), on: glOn(), sel: GLs.selPath, act: actName };
    },
    mshot: async function () {
      await choose(fth('V_NAME'), 'sortAsc');
      rclick(fth('V_NAME'));
      R.chk.open = !!menu();
    },
    // (2026-10-24, hlhead; the user: "shouldnt column header right clicks also have a highlight menu") Highlight... right
    // after Column options: the column's highlight rules alone in the popover (no other section), Header among a rule's
    // Apply to; Back (the rule's, then the popover's) to the menu; none on '#'; none where Column Organization is closed
    mhl: async function () {
      document.getElementById('settingsPanel').classList.add('is-open'); window.Penumbra.refreshSettingsColumns();
      await sleep(200);
      var th = fth('V_AMOUNT');
      rclick(th);
      var a = acts();
      R.info.acts = a;
      R.chk.hlItem = a.indexOf('options') >= 0 && a.indexOf('highlight') === a.indexOf('options') + 1 && !!item('highlight')
        && item('highlight').querySelector('.pnb-hm-label').textContent === 'Highlight...';
      closeMenu();
      await choose(th, 'highlight');
      var pop = document.querySelector('.sp-sumtype-menu.pnb-colopt');
      var secs = pop ? Array.prototype.filter.call(pop.children, function (n) { return n.classList.contains('pnb-colopt-sec'); }).map(function (s) { return s.getAttribute('data-sec'); }).join() : '';
      R.info.secs = secs;
      R.chk.hlAlone = !!pop && secs === 'highlight' && !!pop.querySelector('[data-co="hl-add"]') && pop.textContent.indexOf('V_AMOUNT') >= 0;
      if (pop) { pop.querySelector('[data-co="hl-add"]').click(); await sleep(80); }
      R.chk.hlHeaderOption = !!document.querySelector('.sp-sumtype-menu.pnb-colopt .pnb-hl-ed [data-co="hl-to"][value="header"]');
      var hb = document.querySelector('.sp-sumtype-menu.pnb-colopt [data-co="hl-back"]');
      if (hb) { hb.click(); await sleep(80); }
      var bkb = document.querySelector('.sp-sumtype-menu.pnb-colopt [data-co="back"]');
      if (bkb) bkb.click();
      await sleep(200);
      var bt = menu() && menu().querySelector('.pnb-hm-name');
      R.chk.hlBack = !!bkb && !document.querySelector('.sp-sumtype-menu.pnb-colopt') && !!bt && bt.textContent === 'V_AMOUNT';
      closeMenu();
      // (the review) from the keyboard: Highlight... puts the focus in the popover (its first button - the column has no
      // rule, so no Reset to land on)
      var kth = fth('V_AMOUNT');
      if (!kth.hasAttribute('tabindex')) kth.setAttribute('tabindex', '0');
      kth.focus();
      rclick(kth, true);
      var hi = item('highlight');
      if (hi) { hi.focus(); hi.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); }
      await sleep(450);
      var kp = document.querySelector('.sp-sumtype-menu.pnb-colopt'), ae = document.activeElement;
      R.info.kbdFocus = ae ? [ae.tagName, ae.getAttribute('data-co'), (ae.textContent || '').trim().slice(0, 30), !!kp] : null;
      R.chk.hlKbdFocus = !!kp && !!ae && kp.contains(ae) && ae.tagName === 'BUTTON';
      if (ae) ae.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await sleep(200);
      if (document.querySelector('.sp-sumtype-menu.pnb-colopt') && window.Penumbra.headerMenu && window.Penumbra.headerMenu.closeColOpts) window.Penumbra.headerMenu.closeColOpts();
      closeMenu();
      // (the second review) with a rule of the viewer's own (Reset on): from the keyboard the focus is on the rules' first
      // button, never Reset - Enter there took every rule of theirs off at once; Reset: the focus stays in the rules
      function popClose() {
        var x = document.querySelector('.sp-sumtype-menu.pnb-colopt');
        if (x && window.Penumbra.headerMenu && window.Penumbra.headerMenu.closeColOpts) window.Penumbra.headerMenu.closeColOpts();
        closeMenu();
      }
      await choose(fth('V_AMOUNT'), 'highlight');
      var p2 = document.querySelector('.sp-sumtype-menu.pnb-colopt');
      if (p2 && p2.querySelector('[data-co="hl-add"]')) { p2.querySelector('[data-co="hl-add"]').click(); await sleep(80); }
      var hv = document.querySelector('.sp-sumtype-menu.pnb-colopt .pnb-hl-ed [data-co="hl-v"]');
      if (hv) { hv.focus(); hv.value = '50,000'; hv.dispatchEvent(new Event('input', { bubbles: true })); await sleep(600); }
      var hdn = document.querySelector('.sp-sumtype-menu.pnb-colopt [data-co="hl-done"]');
      if (hdn) { hdn.click(); await sleep(200); }
      popClose();
      await sleep(150);
      kth.focus();
      rclick(kth, true);
      var hi2 = item('highlight');
      if (hi2) { hi2.focus(); hi2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); }
      await sleep(450);
      var kp2 = document.querySelector('.sp-sumtype-menu.pnb-colopt'), ae2 = document.activeElement, rb = kp2 && kp2.querySelector('button.pnb-colopt-reset');
      R.info.kbd2 = ae2 ? [ae2.tagName, ae2.className, ae2.getAttribute('data-co'), (ae2.textContent || '').trim().slice(0, 30), !!rb && !rb.disabled] : null;
      R.chk.hlKbdNotReset = !!kp2 && !!rb && !rb.disabled && !!ae2 && kp2.contains(ae2) && ae2 !== rb && !!ae2.closest('[data-sec="highlight"]');
      if (rb) { rb.click(); await sleep(250); }
      var ae3 = document.activeElement;
      R.info.reset = ae3 ? [ae3.tagName, ae3.className, ae3.getAttribute('data-co'), (ae3.textContent || '').trim().slice(0, 30)] : null;
      R.chk.hlResetFocus = !!rb && !!ae3 && !!kp2 && kp2.contains(ae3) && ae3.tagName === 'BUTTON' && !ae3.disabled && !!ae3.closest('[data-sec="highlight"]');
      popClose();
      await sleep(150);
      var num = document.querySelector('#tableHeader th[data-column="#"]');
      rclick(num);
      R.chk.hlNotNum = !!menu() && acts().indexOf('highlight') < 0 && acts().indexOf('sortAsc') >= 0;
      closeMenu();
      window.penumbra_vars.isAdmin = false;
      window._penumbraHideColumns = true;
      rclick(fth('V_NAME'));
      R.chk.hlNotRestricted = !!menu() && acts().indexOf('highlight') < 0 && acts().indexOf('sortAsc') >= 0;
      closeMenu();
    },
    // (2026-10-25, nestgb; the user: "When right clicking on a column that uses JSON, the group by option should become a
    // flyout that shows the group by each nested subrow"; nestcopy: "this process should be repeated for the copy distinct
    // values ... their own menu section, with their own static header stating the nested sub-column" - they chose one
    // section, a list per column) H_JSON shown (and H_TEXT: a nested table of its own from row 7; H_NULL: empty tables):
    // its menu has no Group by and no Copy distinct values of its own; it ends with a Nested columns section, one item per
    // column of its tables, each opening its own list with its name on top - Group by it (a row joins the group of each
    // value its table holds: the bands checked against the fixture; "instead" in a grouped view, the one grouped by now
    // ticked) and Copy distinct values (the clipboard checked against the fixture; Other... opens Copy on its own option);
    // from the keyboard. A plain column keeps its own items (nsPlain); a column named in digits keeps the menu (nsDigitSafe).
    // (the review, v2) nothing drawn to name them (a hidden column's lazy cells stay empty); "Nested column X" to a screen
    // reader; the tables' own case in the labels; no whole-column copy while it holds nested tables; none of it where the
    // report hides Clipboard; a tall menu scrolls to the keyboard's item.
    mnestgb: async function () {
      var l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      // H_TEXT hidden: its cells are left empty (lazy) until something needs them - H_JSON's menu and a column's list do not
      function cellsOf(name) {
        var t = fth(name), id = t ? t.getAttribute('data-column') : null, tds = id === null ? [] : document.querySelectorAll('#resultsTable tbody td[data-column="' + id + '"]');
        return { n: tds.length, lazy: Array.prototype.filter.call(tds, function (td) { return td.hasAttribute('data-pnb-lazy'); }).length,
          drawn: Array.prototype.filter.call(tds, function (td) { return !!td.querySelector('.raw-json-data'); }).length };
      }
      var c0 = cellsOf('H_TEXT');
      rclick(fth('H_JSON'));
      if (item('nestcol-2') && item('nestcol-2').getAttribute('aria-haspopup') === 'menu') sub('nestcol-2');
      var nd1 = !!item('nestcopy-2');
      closeMenu();
      var c1 = cellsOf('H_TEXT');
      R.info.noDraw = [c0, c1, nd1];
      R.chk.nsNoDraw = nd1 && c0.lazy > 0 && c0.drawn === 0 && c1.lazy === c0.lazy && c1.drawn === 0;
      l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_TEXT' || c.colName === 'H_NULL') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      var FX = window.__rowsFixture;
      function subsOf(r, key) { return r.H_JSON ? JSON.parse(r.H_JSON.substring(6)).map(function (x) { return String(x[key]); }) : []; }
      function want(key) {
        var w = Object.create(null);
        FX.forEach(function (r) {
          var vs = subsOf(r, key);
          if (!vs.length) { w['[Blank]'] = (w['[Blank]'] || 0) + 1; return; }
          vs.filter(function (v, i) { return vs.indexOf(v) === i; }).forEach(function (v) { w[v] = (w[v] || 0) + 1; });
        });
        return w;
      }
      function bandsMatch(key) {
        var w = want(key), ks = Object.keys(w), got = Object.create(null);
        tops().forEach(function (wr) { got[wr.getAttribute('data-group-key')] = wr.querySelectorAll('tbody tr').length; });
        var gk = Object.keys(got);
        var bad = ks.filter(function (k) { return got[k] !== w[k]; }).concat(gk.filter(function (k) { return !(k in w); }));
        R.info['bands_' + key] = { want: ks.length, got: gk.length, bad: bad.slice(0, 5).map(function (k) { return [k, w[k], got[k]]; }) };
        return ks.length > 2 && gk.length === ks.length && bad.length === 0;
      }
      // the distinct values a copy of H_JSON's key gives: the flat rows the filter keeps, in their order, each table's rows in order
      function distinctSub(key) {
        var seen = Object.create(null), out = [];
        Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) {
          if (tr.classList.contains('search-hidden')) return;
          var r = FX[parseInt(tr.cells[0].textContent, 10) - 1];
          if (r) subsOf(r, key).forEach(function (v) { if (v && !seen[v]) { seen[v] = 1; out.push(v); } });
        });
        return out;
      }
      function lastClip() { return window.__clip && window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      function isList(el) { return !!el && el.getAttribute('aria-haspopup') === 'menu'; }
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function heads(p) { return p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hm-head'), function (h) { return h.textContent; }) : []; }
      function nestActs() { return acts().filter(function (a) { return /^nestcol-/.test(a); }); }
      function nestLabels() { return nestActs().map(function (a) { return lab(item(a)); }); }
      // the Nested columns heading sits after the column's tools (Calculated column) and before the menu's foot
      function sectionPlaced() {
        var m = menu(); if (!m) return false;
        var kids = Array.prototype.slice.call(m.children), h = kids.filter(function (k) { return k.classList.contains('pnb-hm-head') && k.textContent === 'Nested columns'; })[0];
        var calc = item('calc'), clr = item('clearPrefs');
        return !!h && (!calc || kids.indexOf(calc) < kids.indexOf(h)) && (!clr || kids.indexOf(h) < kids.indexOf(clr));
      }
      var th = fth('H_JSON');
      rclick(th);
      R.info.acts = acts();
      R.chk.nsSection = !!menu() && acts().indexOf('groupBy') < 0 && acts().indexOf('copy') < 0 && acts().indexOf('copyName') >= 0 && sectionPlaced()
        && nestActs().join() === 'nestcol-0,nestcol-1,nestcol-2' && nestLabels().join() === 'SUB_ID,SUB_AMT,SUB_NAME' && nestActs().every(function (a) { return isList(item(a)); });
      // a screen reader hears each one as a nested column (the heading is no stop for it)
      R.info.aria = nestActs().map(function (a) { return item(a).getAttribute('aria-label'); });
      R.chk.nsAria = nestActs().length === 3 && nestActs().every(function (a) { return item(a).getAttribute('aria-label') === 'Nested column ' + lab(item(a)); });
      if (isList(item('nestcol-2'))) sub('nestcol-2');
      var p2 = subPanel();
      R.info.list = [heads(p2), subActs(), subLabels()];
      R.chk.nsColList = !!p2 && heads(p2).join() === 'SUB_NAME' && subActs().join() === 'groupBy-2,nestcopy-2,neststats-2' && lab(item('groupBy-2')) === 'Group by SUB_NAME'
        && item('groupBy-2').getAttribute('aria-checked') === 'false' && isList(item('nestcopy-2'));
      closeMenu();
      // another nested table's columns are its own column's, never H_JSON's; its tables start at row 7 (both engines see it)
      rclick(fth('H_TEXT'));
      R.info.listText = nestLabels();
      var ownOk = nestLabels().join() === 'NOTE_KIND,NOTE_DAYS';
      if (isList(item('nestcol-0'))) sub('nestcol-0');
      R.chk.nsOwnOnly = ownOk && lab(item('groupBy-0')) === 'Group by NOTE_KIND' && isList(item('nestcopy-0'));
      closeMenu();
      // (guard) a plain column keeps its own items
      rclick(fth('V_STATUS'));
      R.chk.nsPlain = !!item('groupBy') && !item('groupBy').hasAttribute('aria-haspopup') && lab(item('groupBy')) === 'Group by this column'
        && isList(item('copyMenu')) && isList(reach('copy')) && !nestActs().length && heads(menu()).indexOf('Nested columns') < 0;   // (2026-10-27, copymenu) its Copy list
      closeMenu();
      // a nested-table column whose tables hold no column: one greyed line with the reason
      rclick(fth('H_NULL'));
      var nn = item('nestnone');
      R.info.none = nn ? [lab(nn), nn.getAttribute('aria-disabled'), nn.getAttribute('title'), acts()] : acts();
      R.chk.nsNone = !!nn && nn.getAttribute('aria-disabled') === 'true' && nn.getAttribute('title') === 'Its nested tables have no columns'
        && heads(menu()).indexOf('Nested columns') >= 0 && acts().indexOf('groupBy') < 0 && acts().indexOf('copy') < 0 && acts().indexOf('copyMenu') < 0;   // (2026-10-27, copymenu)
      closeMenu();
      // (guard) a column named in digits (jQuery's data() hands it back as a number, and the grouping picker's own list throws
      // on it): the nested column's menu still opens
      $(fth('V_ID')).data('colname', 2021);
      var dOpen = false;
      try { dOpen = rclick(th) && !!menu() && acts().indexOf('sortAsc') >= 0; } catch (eD) { R.info.digit = String(eD); }
      $(fth('V_ID')).removeData('colname');
      R.chk.nsDigitSafe = dOpen;
      closeMenu();
      // (guard; 2026-10-25, digitcol) the grouping picker's list throwing for any reason (a stub - a column named in digits
      // throws no more): the nested column's menu still opens (main.js's catch in penumbraHeaderNestedFields)
      var sbWas = window._penumbraSearchBuilder, tOpen = false;
      window._penumbraSearchBuilder = { getAvailableColumns: function () { throw new Error('the grouping list threw (stub)'); } };
      try { tOpen = rclick(th) && !!menu() && acts().indexOf('sortAsc') >= 0; } catch (eT) { R.info.listThrows = String(eT); }
      if (sbWas === undefined) { delete window._penumbraSearchBuilder; } else { window._penumbraSearchBuilder = sbWas; }
      R.chk.nsListThrows = tOpen;
      closeMenu();
      // the tables' own case: a key Copy reads as "Sub_Name" (group mode's SUB_NAME) is named so on the item, its list's
      // heading and its Group by (the copy's names stubbed for the menu's build)
      var realCF = A().nestedCopyFields;
      A().nestedCopyFields = function (c) { var r = realCF.apply(this, arguments); return (r && String(c) === 'H_JSON') ? r.map(function (s) { return s === 'SUB_NAME' ? 'Sub_Name' : s; }) : r; };
      try {
        rclick(th);
        var caseLab = lab(item('nestcol-2'));
        if (isList(item('nestcol-2'))) sub('nestcol-2');
        R.info.caseLab = [caseLab, heads(subPanel()), subLabels()];
        R.chk.nsCase = caseLab === 'Sub_Name' && heads(subPanel()).join() === 'Sub_Name' && lab(item('groupBy-2')) === 'Group by Sub_Name';
      } finally { A().nestedCopyFields = realCF; }
      closeMenu();
      // the whole column's Copy distinct values never comes back while it holds nested tables: with neither engine naming a
      // column of them (the grouping picker throwing, no row shown holding one) the section says so
      var realNF = A().nestedFields, realCF2 = A().nestedCopyFields;
      A().nestedFields = function () { return null; };
      A().nestedCopyFields = function () { return null; };
      try {
        rclick(th);
        R.info.noRaw = acts();
        R.chk.nsNoRaw = !!menu() && acts().indexOf('copy') < 0 && acts().indexOf('copyMenu') < 0 && acts().indexOf('nestnone') >= 0 && heads(menu()).indexOf('Nested columns') >= 0;
      } finally { A().nestedFields = realNF; A().nestedCopyFields = realCF2; }
      closeMenu();
      // the report hides Clipboard (body.restrict-clipboard, as its View Option does): no Copy distinct values - the nested
      // tables' or a plain column's - and the copy itself refused
      window.__clip = window.__clip || [];
      var clipActs = [], plainCopy = true, refused = false, clipsB = window.__clip.length;
      document.body.classList.add('restrict-clipboard');
      try {
        rclick(th);
        if (isList(item('nestcol-2'))) sub('nestcol-2');
        clipActs = subActs();
        closeMenu();
        rclick(fth('V_STATUS'));
        plainCopy = !!item('copy') || !!item('copyMenu') || !!reach('copy');   // (2026-10-27, copymenu) or in a Copy list
        closeMenu();
        refused = typeof A().copyNested === 'function' && A().copyNested('H_JSON', 'SUB_NAME', ',') === false;
        await sleep(300);
      } finally { document.body.classList.remove('restrict-clipboard'); }
      R.info.clipOff = { acts: clipActs, plainCopy: plainCopy, refused: refused, clips: window.__clip.length - clipsB };
      R.chk.nsClipOff = clipActs.join() === 'groupBy-2,neststats-2' && !plainCopy && refused && window.__clip.length === clipsB;
      // Copy distinct values of SUB_NAME: the delimiter list, then a comma copy of the fixture's values
      rclick(th);
      if (isList(item('nestcol-2'))) sub('nestcol-2');
      if (isList(item('nestcopy-2'))) sub('nestcopy-2');
      var pc = subPanel();
      R.info.copyList = [heads(pc), subActs()];
      var listOk = !!pc && heads(pc).join() === 'Delimited by'
        && ['space', 'comma', 'semicolon', 'tab', 'newline', 'other'].every(function (d) { return subActs().indexOf('nestcopy-2-' + d) >= 0; });
      var cc = item('nestcopy-2-comma');
      if (cc) cc.click();
      await sleep(700);
      var wantN = distinctSub('SUB_NAME');
      R.info.copy = { got: lastClip() && lastClip().slice(0, 120), want: wantN.join(',').slice(0, 120) };
      R.chk.nsCopy = listOk && !!cc && wantN.length > 5 && lastClip() === wantN.join(',');
      // Other...: Copy on Single Column (Distinct), its own option for H_JSON's SUB_NAME chosen, the delimiter box focused
      rclick(th);
      if (isList(item('nestcol-2'))) sub('nestcol-2');
      if (isList(item('nestcopy-2'))) sub('nestcopy-2');
      var co = item('nestcopy-2-other');
      if (co) co.click();
      await sleep(600);
      R.info.other = { vis: $('#copyActionsLightbox').is(':visible'), sel: $('#copyColumnSelector').val(), act: document.activeElement && document.activeElement.id };
      R.chk.nsCopyOther = !!co && $('#copyActionsLightbox').is(':visible') && $('input[name="copyFormat"][value="single_col"]').is(':checked')
        && $('#copyColumnSelector').val() === 'H_JSON-SUB_NAME' && document.activeElement === document.getElementById('copyDelimiterInput');
      $('#copyActionsLightbox').hide();
      // (the review, v3) a snapshot comparison numbers its rows afresh and keys its cells by place: no nested names from it
      var cmpN = 'n/a', cmpP = 'n/a';
      document.body.classList.add('snapshot-comparison-active');
      try { if (typeof A().nestedCopyFields === 'function') { cmpN = A().nestedCopyFields('H_JSON'); cmpP = A().nestedCopyPlan(); } }
      finally { document.body.classList.remove('snapshot-comparison-active'); }
      R.info.cmp = [cmpN, cmpP];
      R.chk.nsCmpNone = cmpN === null && Array.isArray(cmpP) && cmpP.length === 0;
      // a @@JSON value inside a nested table renders its own hidden copy INSIDE the table, ahead of the cell's: the copy and
      // Copy's own list read the cell's own copy (the nested sort's rule), never the inner one (stand-ins in every row here)
      var hid = fth('H_JSON').getAttribute('data-column'), fakes = [], innClip = null, innOpts = [];
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody td[data-column="' + hid + '"]'), function (td) {
        var box = td.firstElementChild;
        if (!box || box.classList.contains('raw-json-data') || !td.querySelector('.raw-json-data')) return;
        var f = document.createElement('div'); f.className = 'raw-json-data'; f.style.display = 'none'; f.textContent = '[{"INNER_X":"zzz"}]';
        box.insertBefore(f, box.firstChild); fakes.push(f);
      });
      var innB = window.__clip.length;
      try {
        rclick(th);
        if (isList(item('nestcol-2'))) sub('nestcol-2');
        if (isList(item('nestcopy-2'))) sub('nestcopy-2');
        var ic = item('nestcopy-2-comma');
        if (ic) ic.click();
        await sleep(700);
        innClip = window.__clip.length > innB ? lastClip() : null;
        rclick(th);
        if (isList(item('nestcol-2'))) sub('nestcol-2');
        if (isList(item('nestcopy-2'))) sub('nestcopy-2');
        var io = item('nestcopy-2-other');
        if (io) io.click();
        await sleep(600);
        innOpts = $('#copyColumnSelector option').map(function () { return this.value; }).get();
        $('#copyActionsLightbox').hide();
      } finally { fakes.forEach(function (f) { f.remove(); }); }
      R.info.inner = { fakes: fakes.length, clip: innClip && innClip.slice(0, 80), opts: innOpts.filter(function (v) { return /^H_JSON-/.test(v); }) };
      R.chk.nsInnerOwn = fakes.length > 5 && innClip === distinctSub('SUB_NAME').join(',') && innOpts.indexOf('H_JSON-SUB_NAME') >= 0 && innOpts.indexOf('H_JSON-INNER_X') < 0;
      // (2026-10-25, neststats; the user: "Should subcolumns have their own column stats in the flyout menu? If its cheap we
      // should add it") each column's list ends with Column stats over its tables' values in the rows the filter keeps:
      // SUB_AMT's row count, total and range, SUB_NAME's unique count (the fixture's); a filter on V_STATUS keeps fewer
      function statInfo(p) { var o = {}; if (p) Array.prototype.forEach.call(p.querySelectorAll('.pnb-hm-info'), function (r) { var k = r.querySelector('.pnb-hm-info-k'), v = r.querySelector('.pnb-hm-info-v'); if (k && v) o[k.textContent] = v.textContent; }); return o; }
      function keptSubs(key) {
        var out = [];
        Array.prototype.forEach.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) {
          if (tr.classList.contains('search-hidden')) return;
          var r = FX[parseInt(tr.cells[0].textContent, 10) - 1];
          if (r && r.H_JSON) JSON.parse(r.H_JSON.substring(6)).forEach(function (x) { out.push(x[key] == null ? '' : String(x[key])); });
        });
        return out;
      }
      function fmtN(x) { return Number(x).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
      function statsOf(k) {
        rclick(fth('H_JSON'));
        if (isList(item('nestcol-' + k))) sub('nestcol-' + k);
        if (isList(item('neststats-' + k))) sub('neststats-' + k);
        var p = subPanel(), o = { head: heads(p).join('|'), info: statInfo(p) };
        closeMenu();
        return o;
      }
      function setSearchNs(t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); }
      var amt = keptSubs('SUB_AMT'), amtN = amt.filter(function (v) { return v !== ''; }).map(Number), amtSum = amtN.reduce(function (a, b) { return a + b; }, 0);
      var sA = statsOf(1);
      var nms = keptSubs('SUB_NAME').filter(function (v) { return v !== ''; }), nmU = Object.keys(nms.reduce(function (o, v) { o[v] = 1; return o; }, {})).length;
      var sN = statsOf(2);
      R.info.stats = { amt: sA, name: sN, want: [amt.length, amtSum, nmU] };
      R.chk.nsStats = amt.length > 50 && sA.head.indexOf('Over the ' + fmtN(amt.length) + ' rows of its tables in the rows the filter keeps') === 0
        && sA.info['Total'] === fmtN(amtSum) && sA.info['Smallest'] === fmtN(Math.min.apply(null, amtN)) && sA.info['Largest'] === fmtN(Math.max.apply(null, amtN))
        && sN.info['Unique'] === (nms.length > 1 && nmU === nms.length ? 'all' : fmtN(nmU));
      A().filterAdd('V_STATUS', 'Open', false);
      await sleep(900);
      var amtF = keptSubs('SUB_AMT'), sF = statsOf(1);
      setSearchNs('');
      await sleep(900);
      R.info.statsF = { want: amtF.length, all: amt.length, head: sF.head };
      R.chk.nsStatsFilter = amtF.length > 0 && amtF.length < amt.length && sF.head.indexOf('Over the ' + fmtN(amtF.length) + ' rows of its tables in the rows the filter keeps') === 0;
      // (the review) a value that is a table of its own (an object, a list, @@JSON) is no value: counted apart, With a table
      // (the values stubbed for the menu: 5 and 7, a blank, two tables)
      var nvReal = A().nestedValues, tblInfo = null;
      A().nestedValues = function () { var a = ['5', '7', '']; a.tables = 2; return a; };
      try { var sT = statsOf(1); tblInfo = sT; } finally { A().nestedValues = nvReal; }
      R.info.statsT = tblInfo;
      R.chk.nsStatsTables = !!tblInfo && tblInfo.head.indexOf('Over the 5 rows of its tables in the rows the filter keeps') === 0 && tblInfo.info['With a table'] === '2'
        && tblInfo.info['Total'] === '12' && tblInfo.info['Empty'] === '1';
      // (guard) a main.js without nestedValues (a stale cache) where the report hides Clipboard and Grouping: no section of
      // lists with nothing in them, and the whole column's Copy distinct values still left out
      var nvKeep = A().nestedValues, staleActs = null;
      delete A().nestedValues;
      document.body.classList.add('restrict-clipboard'); document.body.classList.add('restrict-grouping');
      try { rclick(th); staleActs = acts(); closeMenu(); }
      finally { document.body.classList.remove('restrict-clipboard'); document.body.classList.remove('restrict-grouping'); if (nvKeep) A().nestedValues = nvKeep; }
      R.info.stale = staleActs;
      R.chk.nsStaleNoEmpty = !!staleActs && staleActs.indexOf('sortAsc') >= 0 && !staleActs.some(function (a) { return /^nestcol-/.test(a); }) && staleActs.indexOf('copy') < 0;
      // the mouse, flat: Group by SUB_NAME
      var asked = [];
      window.confirm = function (m) { asked.push(String(m)); return true; };
      rclick(th);
      if (isList(item('nestcol-2'))) sub('nestcol-2');
      var pickN = item('groupBy-2');
      if (pickN) pickN.click();
      var g1 = !!pickN && await groupedBy('SUB_NAME');
      await sleep(400);
      R.chk.nsGroups = g1 && bandsMatch('SUB_NAME') && asked.length === 0;
      // the mouse, grouped: Ungroup before the section; SUB_NAME ticked, SUB_ID "instead"; SUB_ID picked
      var gt = g1 ? gth('H_JSON') : null;
      if (gt) rclick(gt);
      var ugFirst = !!gt && acts().indexOf('ungroup') >= 0 && sectionPlaced();
      if (gt && isList(item('nestcol-2'))) sub('nestcol-2');
      var t2 = item('groupBy-2'), tick2 = t2 ? [lab(t2), t2.getAttribute('aria-checked')].join('|') : '';
      if (gt && isList(item('nestcol-0'))) sub('nestcol-0');
      var t0 = item('groupBy-0'), tick0 = t0 ? [lab(t0), t0.getAttribute('aria-checked')].join('|') : '';
      R.info.grouped = { ugFirst: ugFirst, tick2: tick2, tick0: tick0 };
      R.chk.nsGroupedTick = ugFirst && tick2 === 'Group by SUB_NAME|true' && tick0 === 'Group by SUB_ID instead|false';
      if (t0 && tick0) t0.click();
      var g2 = !!t0 && !!tick0 && await groupedBy('SUB_ID');
      await sleep(400);
      R.chk.nsRegroup = g2 && bandsMatch('SUB_ID');
      closeMenu();
      // the keyboard, flat: the menu from the heading, ArrowDown to SUB_NAME, ArrowRight opens its list on Group by (the
      // heading is no stop), Enter groups; then the copy: ArrowDown to Copy distinct values, ArrowRight, comma, Enter
      async function kbdTo(el, act) {
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
        el.focus(); rclick(el, true);
        for (var n = 0; n < 40 && menu() && (document.activeElement && document.activeElement.getAttribute('data-act')) !== act; n++) keyOn('ArrowDown');
        return !!document.activeElement && document.activeElement.getAttribute('data-act') === act;
      }
      await flat();
      await sleep(300);
      var kth = fth('H_JSON');
      var onN = await kbdTo(kth, 'nestcol-2');
      if (onN) keyOn('ArrowRight');
      await sleep(100);
      var ae = document.activeElement;
      R.info.kbd = { onN: onN, ae: ae ? ae.getAttribute('data-act') : null, sub: !!subPanel() };
      R.chk.nsKbdOpens = onN && !!subPanel() && !!ae && ae.getAttribute('data-act') === 'groupBy-2' && subPanel().contains(ae);
      if (R.chk.nsKbdOpens) keyOn('Enter');
      var g3 = R.chk.nsKbdOpens && await groupedBy('SUB_NAME');
      await sleep(400);
      R.chk.nsKbdPick = !!g3 && !menu() && bandsMatch('SUB_NAME');
      await flat();
      await sleep(300);
      var clipsBefore = (window.__clip || []).length;
      var onN2 = await kbdTo(fth('H_JSON'), 'nestcol-2');
      if (onN2) { keyOn('ArrowRight'); await sleep(80); keyOn('ArrowDown'); }
      var onCopy = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'nestcopy-2';
      if (onCopy) { keyOn('ArrowRight'); await sleep(80); }
      var onSpace = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'nestcopy-2-space';
      if (onSpace) { keyOn('ArrowDown'); keyOn('Enter'); }
      await sleep(700);
      R.info.kbdCopy = { onN2: onN2, onCopy: onCopy, onSpace: onSpace, clips: (window.__clip || []).length - clipsBefore };
      R.chk.nsKbdCopy = onCopy && onSpace && (window.__clip || []).length > clipsBefore && lastClip() === distinctSub('SUB_NAME').join(',');
      closeMenu();
      // a menu taller than the window scrolls (held to 150px here): End, then Home, keeps the keyboard's item in sight - the
      // menu's own scroll, never the page's
      var sth = fth('H_JSON');
      if (!sth.hasAttribute('tabindex')) sth.setAttribute('tabindex', '0');
      sth.focus(); rclick(sth, true);
      var mEl = menu(), y0 = window.scrollY;
      function inSight() { var ae = document.activeElement; if (!mEl || !ae || !mEl.contains(ae)) return false; var r = ae.getBoundingClientRect(), mr = mEl.getBoundingClientRect(); return r.top >= mr.top - 1 && r.bottom <= mr.bottom + 1; }
      if (mEl) mEl.style.maxHeight = '150px';
      keyOn('End'); await sleep(80);
      var endOk = !!mEl && inSight() && mEl.scrollTop > 0;
      keyOn('Home'); await sleep(80);
      var homeOk = !!mEl && inSight() && mEl.scrollTop === 0;
      R.info.kbdScroll = { endOk: endOk, homeOk: homeOk, top: mEl ? mEl.scrollTop : null, y: [y0, window.scrollY], ae: document.activeElement && document.activeElement.getAttribute('data-act') };
      R.chk.nsKbdScroll = endOk && homeOk && window.scrollY === y0;
      closeMenu();
    },
    // (2026-10-25, nestgb / nestcopy) the grouped view a report opens in (by H_GROUP; the List layout's module loaded, as index.php
    // has it): H_JSON's heading has Ungroup and the Nested columns section, its items "instead", nothing ticked; from the keyboard
    // SUB_NAME regroups (13 groups); there SUB_NAME is ticked and picking it again changes nothing; Copy distinct values in the
    // grouped view copies every group's rows' values
    ggnest: async function () {
      var l = A().layout();
      l.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; });
      A().applyLayout(l);
      await sleep(700);
      function isList(el) { return !!el && el.getAttribute('aria-haspopup') === 'menu'; }
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function nestActs() { return acts().filter(function (a) { return /^nestcol-/.test(a); }); }
      var names = Object.create(null), blank = false;
      window.__rowsFixture.forEach(function (r) { if (!r.H_JSON) { blank = true; return; } JSON.parse(r.H_JSON.substring(6)).forEach(function (x) { names[String(x.SUB_NAME)] = 1; }); });
      var wantN = Object.keys(names).length + (blank ? 1 : 0);
      var th = gth('H_JSON');
      if (th) rclick(th);
      R.info.section = th ? { acts: acts(), labels: nestActs().map(function (a) { return lab(item(a)); }) } : null;
      var secOk = !!th && acts().indexOf('ungroup') >= 0 && acts().indexOf('groupBy') < 0 && acts().indexOf('copy') < 0
        && nestActs().map(function (a) { return lab(item(a)); }).join() === 'SUB_ID,SUB_AMT,SUB_NAME';
      if (secOk && isList(item('nestcol-1'))) sub('nestcol-1');
      var g1 = item('groupBy-1');
      R.chk.gnSection = secOk && !!g1 && lab(g1) === 'Group by SUB_AMT instead' && g1.getAttribute('aria-checked') === 'false';
      closeMenu();
      // the keyboard: from the heading, ArrowDown to SUB_NAME, ArrowRight (onto Group by), Enter
      var kth = gth('H_JSON');
      if (kth && !kth.hasAttribute('tabindex')) kth.setAttribute('tabindex', '0');
      if (kth) { kth.focus(); rclick(kth, true); }
      for (var n = 0; n < 40 && menu() && (document.activeElement && document.activeElement.getAttribute('data-act')) !== 'nestcol-2'; n++) keyOn('ArrowDown');
      var onN = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'nestcol-2';
      if (onN) keyOn('ArrowRight');
      await sleep(100);
      var ae = document.activeElement;
      R.info.kbd = { onN: onN, ae: ae ? ae.getAttribute('data-act') : null, label: lab(ae) };
      R.chk.gnKbdOpens = onN && !!subPanel() && !!ae && ae.getAttribute('data-act') === 'groupBy-2' && lab(ae) === 'Group by SUB_NAME instead';
      if (R.chk.gnKbdOpens) keyOn('Enter');
      var g = R.chk.gnKbdOpens && await groupedBy('SUB_NAME');
      await sleep(700);
      R.info.after = { gcol: A() && A().groupingColumn(), groups: tops().length, want: wantN, list: glOn() };
      R.chk.gnKbdPick = !!g && !menu() && tops().length === wantN && wantN > 5;
      // ticked now; picked again, nothing changes (the same group boxes)
      var t2 = g ? gth('H_JSON') : null, before = tops()[0] || null;
      if (t2) rclick(t2);
      if (t2 && isList(item('nestcol-2'))) sub('nestcol-2');
      var tk = item('groupBy-2');
      R.info.tick = tk ? [lab(tk), tk.getAttribute('aria-checked')] : null;
      R.chk.gnTick = !!tk && lab(tk) === 'Group by SUB_NAME' && tk.getAttribute('aria-checked') === 'true';
      if (tk && R.chk.gnTick) tk.click();
      await sleep(900);
      R.chk.gnTickNoop = !!tk && R.chk.gnTick && !!before && tops()[0] === before && document.contains(before) && A().groupingColumn() === 'SUB_NAME';
      closeMenu();
      // Copy distinct values in the grouped view: every group's rows (a newline between values)
      window.__clip = window.__clip || [];
      var t3 = gth('H_JSON');
      if (t3) rclick(t3);
      if (t3 && isList(item('nestcol-2'))) sub('nestcol-2');
      if (isList(item('nestcopy-2'))) sub('nestcopy-2');
      var cn = item('nestcopy-2-newline');
      if (cn) cn.click();
      await sleep(700);
      var got = (window.__clip.length ? window.__clip[window.__clip.length - 1] : '') || '';
      R.info.copy = got.slice(0, 120);
      R.chk.gnCopyGrouped = !!cn && got.split('\n').sort().join() === Object.keys(names).sort().join();
      closeMenu();
      // (2026-10-25, neststats, the review) grouped, with a search typed there (it marks the grouped rows alone): a column's
      // Column stats count the rows it keeps, each row once though it sits in several groups
      function setSearchGg(t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); }
      A().filterAdd('V_STATUS', 'Open', false);
      await sleep(900);
      var seenIx = Object.create(null), wantG = 0, headG = '';
      Array.prototype.forEach.call(document.querySelectorAll('#groupedResultsContainer table tbody tr:not(.search-hidden)'), function (tr) {
        var ix = tr.getAttribute('data-row-index');
        if (ix === null) { var hc = tr.querySelector("td[data-column='#']"); ix = hc ? parseInt(hc.textContent, 10) - 1 : NaN; } else { ix = parseInt(ix, 10); }
        if (isNaN(ix) || ix < 0 || seenIx[ix]) return;
        seenIx[ix] = 1;
        var r = window.__rowsFixture[ix];
        if (r && r.H_JSON) wantG += JSON.parse(r.H_JSON.substring(6)).length;
      });
      var tg = gth('H_JSON');
      if (tg) {
        rclick(tg);
        if (isList(item('nestcol-1'))) sub('nestcol-1');
        if (isList(item('neststats-1'))) sub('neststats-1');
        var pg = subPanel(), hg = pg ? pg.querySelector('.pnb-hm-head') : null;
        headG = hg ? hg.textContent : '';
        closeMenu();
      }
      setSearchGg('');
      await sleep(900);
      R.info.statsG = { want: wantG, head: headG, rows: Object.keys(seenIx).length };
      R.chk.gnStatsGrouped = wantG > 0 && Object.keys(seenIx).length < 300 && headG.indexOf('Over the ' + wantG.toLocaleString() + ' rows of its tables') === 0;
    },
    // (2026-10-25, nestgb2; the user: "@@JSON column names shouldn't appear in the command palette's group by, but the
    // nested columns should (just like in group mode UI)") a group's band menu, grouped by H_GROUP then H_GROUP2 with the
    // nested-table columns shown: no list names one; the top level's list ends with their tables' columns, under Nested
    // table columns, one item for a name two tables share; a level below and Add a level below list none (the dialog offers
    // them at level 1 alone) and their Other column... names no nested fields; a pick regroups as the dialog does with the
    // same levels (the groups compared), ticked after, with its Undo; from the keyboard; a hidden one's tables are not read.
    gnnestbd: async function () {
      var G = GM();
      var l = A().layout();
      l.cols.forEach(function (c) { if (NB_COLS.indexOf(c.colName) >= 0) c.visible = true; });
      A().applyLayout(l);
      await sleep(700);
      if (G && tops()[0]) G.layout('stacked', tops()[0]);   // chosen: a regroup keeps it
      await sleep(300);
      var want = nbWant(NB_COLS), wantActs = want.map(function (s) { return 'gby:' + s; });
      function topBand() { var w = tops()[0]; return w ? w.querySelector(':scope > .group-header') : null; }
      function inner() { var w = tops()[0]; return w ? w.querySelector('.group-wrapper[data-group-depth="1"] > .group-header') : null; }
      function listOf(el, parent) { closeMenu(); if (!el || !rclick(el) || !sub(parent)) { closeMenu(); return []; } return nbSeq(); }
      function titleOf(act) { var x = item(act); return x ? (x.getAttribute('title') || '') : null; }
      function noParent(s) { return NB_COLS.every(function (c) { return s.indexOf('gby:' + c) < 0 && s.indexOf('gadd:' + c) < 0; }); }
      function noNest(s) { return s.indexOf('H:Nested table columns') < 0 && want.every(function (n) { return s.indexOf('gby:' + n) < 0 && s.indexOf('gadd:' + n) < 0; }); }
      function plainToo(s) { return s.indexOf('gby:V_STATUS') >= 0 || s.indexOf('gadd:V_STATUS') >= 0; }
      // the four lists: the top band's Group this level by and Add a level below, the inner band's two
      var tBy = listOf(topBand(), 'gBy'), tByOther = titleOf('gby-other');
      var tAdd = listOf(topBand(), 'gAdd');
      var iBy = listOf(inner(), 'gBy'), iByOther = titleOf('gby-other');
      var iAdd = listOf(inner(), 'gAdd'), iAddOther = titleOf('gadd-other');
      closeMenu();
      R.info.lists = { want: want, tBy: tBy, tAdd: tAdd, iBy: iBy, iAdd: iAdd, titles: [tByOther, iByOther, iAddOther], levels: levelsNow() };
      var hi = tBy.indexOf('H:Nested table columns');
      R.chk.nbTopList = levelsNow() === 'H_GROUP,H_GROUP2' && hi > 1 && tBy[hi - 1] === '-' && tBy.slice(0, hi - 1).every(function (a) { return /^gby:V_/.test(a); })
        && tBy.indexOf('gby:V_STATUS') >= 0 && tBy.slice(hi + 1, hi + 1 + want.length).join() === wantActs.join()
        && tBy[hi + 1 + want.length] === '-' && tBy[hi + 2 + want.length] === 'gby-other' && tBy.length === hi + 3 + want.length;
      // (nestqual) a name two tables share: each table's once, as PARENT.KEY, and no pooled bare SUB_NAME beside them
      R.chk.nbDedupe = tBy.filter(function (a) { return a === 'gby:H_JSON.SUB_NAME'; }).length === 1 && tBy.filter(function (a) { return a === 'gby:H_ENT.SUB_NAME'; }).length === 1
        && tBy.indexOf('gby:SUB_NAME') < 0 && tBy.indexOf('gby:ENT_KIND') >= 0 && tBy.indexOf('gby:NOTE_KIND') >= 0;
      R.chk.nbNoParent = [tBy, tAdd, iBy, iAdd].every(function (s) { return plainToo(s) && noParent(s); });
      R.chk.nbInnerNone = [tAdd, iBy, iAdd].every(function (s) { return plainToo(s) && noNest(s); });
      R.chk.nbOtherTitle = /nested fields/.test(tByOther || '') && iByOther !== null && !/nested/.test(iByOther) && iAddOther !== null && !/nested/.test(iAddOther);
      // the mouse: SUB_NAME for the top level (H_JSON's: NB_SUB, nestqual) - the notice with its Undo, the pick ticked after
      var asked = [];
      window.confirm = function (m) { asked.push(String(m)); return true; };
      window.__toasts.length = 0;
      var picked = await chooseIn(topBand(), 'gBy', 'gby:' + NB_SUB);
      var g1 = picked && await until(function () { return levelsNow() === NB_SUB + ',H_GROUP2'; }, 15000);
      await sleep(500);
      var s1 = g1 ? nbShape() : '', ub = undoBtn(/Grouped level 1 by H_JSON\.SUB_NAME/);
      var tk = null;
      if (g1) { var sb = listOf(topBand(), 'gBy'), x = item('gby:' + NB_SUB); tk = (x && sb.length) ? x.getAttribute('aria-checked') : null; }
      closeMenu();
      R.info.pick = { picked: picked, levels: levelsNow(), groups: tops().length, asked: asked.slice(), toasts: window.__toasts.slice(-2), tick: tk };
      R.chk.nbPickTick = !!g1 && tk === 'true';
      if (ub) ub.click();
      R.chk.nbUndo = !!ub && await until(function () { return levelsNow() === 'H_GROUP,H_GROUP2'; }, 15000);
      await sleep(400);
      // the same levels from the dialog: the same groups
      var s2 = await nbDialog([NB_SUB, 'H_GROUP2']);
      R.info.shapes = { n: [s1.split('|').length, s2.split('|').length], s1: s1.slice(0, 240), s2: s2.slice(0, 240) };
      R.chk.nbPick = !!g1 && !!ub && asked.length === 0 && !!s1 && s1 === s2 && tops().length > 5;
      // the keyboard: a top band's name, Shift+F10, down to Group this level by, ArrowRight, down to SUB_ID, Enter
      var bN = topBand(), nmEl = bN ? bN.querySelector('.group-name') : null;
      if (nmEl) { nmEl.focus(); rclick(nmEl, true); }
      for (var n = 0; n < 40 && menu() && (document.activeElement && document.activeElement.getAttribute('data-act')) !== 'gBy'; n++) keyOn('ArrowDown');
      var onBy = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'gBy';
      if (onBy) keyOn('ArrowRight');
      await sleep(100);
      for (var n2 = 0; n2 < 40 && subPanel() && (document.activeElement && document.activeElement.getAttribute('data-act')) !== 'gby:SUB_ID'; n2++) keyOn('ArrowDown');
      var onSub = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'gby:SUB_ID' && !!subPanel() && subPanel().contains(document.activeElement);
      if (onSub) keyOn('Enter');
      var g3 = onSub && await until(function () { return levelsNow() === 'SUB_ID,H_GROUP2'; }, 15000);
      await sleep(400);
      R.info.kbd = { onBy: onBy, onSub: onSub, levels: levelsNow() };
      R.chk.nbKbd = !!g3 && !menu();
      closeMenu();
      // (a guard) a hidden nested-table column's tables are not read: H_ENT hidden, ENT_KIND goes (SUB_NAME stays H_JSON's)
      var l2 = A().layout();
      l2.cols.forEach(function (c) { if (c.colName === 'H_ENT') c.visible = false; });
      A().applyLayout(l2);
      await sleep(700);
      var hBy = listOf(topBand(), 'gBy');
      closeMenu();
      R.info.hidden = hBy;
      R.chk.nbHiddenNot = plainToo(hBy) && hBy.indexOf('gby:ENT_KIND') < 0 && hBy.indexOf('gby:H_ENT') < 0;
      // ...the list: the shown ones' tables' columns alone, SUB_NAME kept (H_JSON's tables, shown, hold it too) - as
      // H_JSON.SUB_NAME (nestqual: the hidden H_ENT's tables still share the name)
      var hi2 = hBy.indexOf('H:Nested table columns'), wantH = nbWant(['H_TEXT', 'H_JSON', 'H_NULL']);
      R.chk.nbHiddenList = hi2 > 0 && hBy.slice(hi2 + 1, hi2 + 1 + wantH.length).join() === wantH.map(function (s) { return 'gby:' + s; }).join()
        && hBy[hi2 + 1 + wantH.length] === '-' && wantH.indexOf(NB_SUB) >= 0;
    },
    // (2026-10-25, nestgb2) the status bar's grouping chip (index.php's, lifted for this scenario), grouped by H_GROUP with
    // every nested-table column hidden (the chip lists every column): no button for one; their tables' columns after the
    // others, under Nested table columns, one button for a shared name; SUB_NAME groups as the dialog does (the groups
    // compared) and is the one lit after; the plain columns keep their buttons, the one grouped by lit (a guard)
    gchipnest: async function () {
      var G = GM();
      if (G && tops()[0]) G.layout('stacked', tops()[0]);   // chosen: the chip's regroup keeps it
      await sleep(300);
      var want = nbWant(NB_COLS);
      function open() { if (!$('#sbColsSeg').hasClass('sb-grp-open')) $('#sbGroup').trigger('click'); }
      function shut() { if ($('#sbColsSeg').hasClass('sb-grp-open')) $('#sbGroup').trigger('click'); }
      function cseq() {
        return Array.prototype.map.call(document.querySelectorAll('#sbGrpCols > *'), function (e) {
          if (e.classList.contains('sb-grp-col')) return 'B:' + e.getAttribute('data-col') + (e.classList.contains('sb-grp-active') ? '*' : '');
          return e.classList.contains('sb-pop-h') ? 'H:' + e.textContent + (e.classList.contains('sb-mt') ? '^' : '') : '?' + e.tagName;
        });
      }
      open();
      await sleep(200);
      var s = cseq();
      R.info.chip = { s: s, want: want, open: $('#sbColsSeg').hasClass('sb-grp-open'), lifted: !!document.getElementById('sbGrpCols') };
      var bi = s.indexOf('H:Nested table columns^');
      R.chk.ncNoParent = s.length > 5 && NB_COLS.every(function (c) { return s.indexOf('B:' + c) < 0 && s.indexOf('B:' + c + '*') < 0; });
      R.chk.ncPlain = s.indexOf('B:V_STATUS') >= 0 && s.indexOf('B:H_GROUP2') >= 0 && s.indexOf('B:H_GROUP*') >= 0;
      R.chk.ncNestList = bi > 0 && s.slice(0, bi).every(function (x) { return /^B:/.test(x); })
        && s.slice(bi + 1).join() === want.map(function (x) { return 'B:' + x; }).join();
      // SUB_NAME (H_JSON's: NB_SUB, nestqual): grouped by it, as the dialog groups by it; lit when the chip opens again
      var asked = [];
      window.confirm = function (m) { asked.push(String(m)); return true; };
      var bt = document.querySelector('#sbGrpCols .sb-grp-col[data-col="' + NB_SUB + '"]');
      if (bt) bt.click();
      var g1 = !!bt && await groupedBy(NB_SUB);
      await sleep(500);
      var s1 = g1 ? nbShape() : '';
      open();
      await sleep(200);
      var sa = cseq();
      shut();
      R.info.after = { s: sa, levels: levelsNow(), groups: tops().length, asked: asked.slice() };
      R.chk.ncActive = !!g1 && sa.indexOf('B:' + NB_SUB + '*') >= 0 && sa.filter(function (x) { return /\*$/.test(x); }).length === 1;
      var s2 = await nbDialog([NB_SUB]);
      R.info.shapes = { n: [s1.split('|').length, s2.split('|').length], s1: s1.slice(0, 240), s2: s2.slice(0, 240) };
      R.chk.ncPick = !!g1 && asked.length === 0 && !!s1 && s1 === s2 && tops().length > 5;
    },
    // (2026-10-26, cstat) Column stats in the grouped view (H_GROUP) with a search typed there - it marks the grouped rows
    // alone, never the flat table's: the rows it keeps (a column's counts, a number's spread, a journal toggle's boxes), as
    // with a search typed before grouping (a guard: live counts that one right) and with none (a guard: every row, read in
    // the groups though all are closed); grouped by SUB_NAME (a row sits in the group of each name its table holds): each
    // row once, and a row whose copy in one group is hidden (a group a summary condition hides marks its own rows) still
    // counted by its copy in another, first copy or last.
    ggstat: async function () {
      var GR = '#groupedResultsContainer table tbody tr';
      function ixOf(tr) { var a = tr.getAttribute('data-row-index'), h; if (a !== null) return parseInt(a, 10); h = tr.querySelector("td[data-column='#']"); return h ? parseInt(h.textContent, 10) - 1 : NaN; }
      // the grouped rows the search keeps: their rows, each once, and every copy
      function keptG() {
        var seen = Object.create(null), ix = [], copies = [];
        Array.prototype.forEach.call(document.querySelectorAll(GR), function (tr) {
          var i = ixOf(tr);
          if (isNaN(i) || i < 0 || !window.__rowsFixture[i] || tr.classList.contains('search-hidden')) return;
          copies.push(tr);
          if (!seen[i]) { seen[i] = 1; ix.push(i); }
        });
        return { ix: ix, copies: copies };
      }
      function flatHidden() { return document.querySelectorAll('#resultsTable > tbody > tr.search-hidden').length; }
      function flatKept() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) { var i = ixOf(tr); return i >= 0 && !!window.__rowsFixture[i] && !tr.classList.contains('search-hidden'); }).length; }
      function headFor(n) { return 'Over the ' + n.toLocaleString() + (n === 1 ? ' row' : ' rows') + ' the filter keeps'; }
      // a grouped heading of the column, one on screen where there is one (a closed group's, a List's other group's, else)
      function gthShown(col) {
        var all = document.querySelectorAll('#groupedResultsContainer table thead th[data-colname="' + col + '"]');
        for (var i = 0; i < all.length; i++) { if (all[i].getClientRects().length) return all[i]; }
        return all[0] || null;
      }
      // its Column stats list: the count heading and the facts
      function statsG(col) {
        closeMenu();
        var th = gthShown(col), o = null;
        if (th && rclick(th) && sub('stats') && subPanel()) {
          var hs = Array.prototype.map.call(subPanel().querySelectorAll('.pnb-hm-head'), function (e) { return e.textContent; });
          o = { head: hs.filter(function (t) { return /^Over the |^No rows/.test(t); })[0] || '', inf: infoMap() };
        }
        closeMenu();
        return o;
      }
      async function marked(want) { return await until(function () { return !!document.querySelector(GR + '.search-hidden') === want; }, 8000); }
      async function cleared() { snipAction('search', ''); var ok = await until(function () { return !flatHidden() && !document.querySelector(GR + '.search-hidden') && keptG().ix.length === 300; }, 10000); await sleep(400); return ok; }
      var openIx = [];
      window.__rowsFixture.forEach(function (r, i) { if (r.V_STATUS === 'Open') openIx.push(i); });
      var openN = openIx.length;
      // no search: every row, read in the groups though every group is closed
      $('#collapseAllGroups').trigger('click');
      var shut = await until(function () { return tops().length > 1 && tops().every(function (w) { return !w.classList.contains('open'); }); }, 5000);
      await sleep(250);
      var s0 = statsG('V_STATUS');
      R.info.csAll = { s: s0, groups: tops().length, closed: shut, gcol: A() && A().groupingColumn(), list: glOn() };
      R.chk.csAll = shut && !!s0 && s0.head === headFor(300) && s0.inf['With a value'] === '300';
      $('#expandAllGroups').trigger('click');
      await sleep(250);
      // a search typed while grouped (Filter to "Open" adds it to the box): the grouped rows marked, the flat table's not
      var fa = A().filterAdd('V_STATUS', 'Open', false);
      var mk = await marked(true);
      await sleep(500);
      var k1 = keptG(), s1 = statsG('V_STATUS');
      R.info.csCount = { added: fa, marked: mk, search: searchVal(), open: openN, kept: k1.ix.length, flatHidden: flatHidden(), s: s1 };
      R.chk.csCount = mk && openN > 0 && openN < 300 && k1.ix.length === openN && flatHidden() === 0 && !!s1 && s1.head === headFor(openN)
        && s1.inf['With a value'] === String(openN) && s1.inf['Unique'] === '1' && s1.inf['Empty'] === '0';
      // a number's spread over those rows
      var amts = openIx.map(function (i) { return parseFloat(String(window.__rowsFixture[i].V_AMOUNT).replace(/[$,]/g, '')); }).sort(function (x, y) { return x - y; });
      var aSum = 0;
      amts.forEach(function (v) { aSum += v; });
      var nf = function (x) { return Number(x).toLocaleString(undefined, { maximumFractionDigits: 2 }); };
      var sA = statsG('V_AMOUNT');
      R.info.csNum = { got: sA, want: [nf(amts[0]), nf(amts[amts.length - 1]), nf(aSum)] };
      R.chk.csNum = mk && amts.length === openN && !!sA && sA.head === headFor(openN) && sA.inf['Smallest'] === nf(amts[0])
        && sA.inf['Largest'] === nf(amts[amts.length - 1]) && sA.inf['Total'] === nf(aSum);
      // a journal toggle's boxes on those rows (the two hooks main.js asks stubbed, as mflat's are)
      var P = window.Penumbra, keepF = P.journalFriendlyCol, keepV = P.journalSearchColumnValue;
      var jOn = openIx.filter(function (i) { return (parseInt(String(window.__rowsFixture[i].V_ID).slice(3), 10) - 1001) % 3 === 0; }).length;
      P.journalFriendlyCol = function (c) { return c === 'V_STATUS' ? 'Done' : (keepF ? keepF(c) : null); };
      P.journalSearchColumnValue = function (m, up) {
        if (up === 'V_STATUS') return { kind: 'toggle', on: (parseInt(String(m.get('V_ID')).slice(3), 10) - 1001) % 3 === 0 };
        return keepV ? keepV(m, up) : null;
      };
      var sJ = null;
      try { sJ = statsG('V_STATUS'); } finally { P.journalFriendlyCol = keepF; P.journalSearchColumnValue = keepV; }
      R.info.csJournal = { got: sJ, want: [jOn, openN - jOn] };
      R.chk.csJournal = mk && jOn > 0 && jOn < openN && !!sJ && sJ.inf['Checked'] === String(jOn) && sJ.inf['Unchecked'] === String(openN - jOn);
      // a search typed BEFORE grouping (a guard: live counts it right): the groups are drawn from the rows it keeps
      var c1 = await cleared();
      var fl = await flat();
      A().filterAdd('V_STATUS', 'Open', false);
      var fm = await until(function () { return flatKept() === openN; }, 8000);
      await sleep(400);
      var rg = await oneClick('H_GROUP') && await until(function () { return keptG().ix.length === openN; }, 8000);
      await sleep(400);
      var k2 = keptG(), s2 = statsG('V_STATUS');
      R.info.csBefore = { cleared: c1, flat: fl, flatMarked: fm, regrouped: rg, kept: k2.ix.length, flatHidden: flatHidden(), s: s2 };
      R.chk.csBefore = fl && fm && rg && k2.ix.length === openN && !!s2 && s2.head === headFor(openN) && s2.inf['With a value'] === String(openN);
      // grouped by SUB_NAME, a search typed there: each row once, though it sits in the group of every name its table holds
      var c2 = await cleared();
      var gs = await oneClick('SUB_NAME') && await until(function () { return keptG().ix.length === 300 && tops().length > 6; }, 10000);
      await sleep(400);
      A().filterAdd('V_STATUS', 'Open', false);
      var mk3 = await marked(true);
      await sleep(500);
      var k3 = keptG(), s3 = statsG('V_STATUS');
      R.info.csOnce = { cleared: c2, grouped: gs, gcol: A() && A().groupingColumn(), groups: tops().length, list: glOn(), marked: mk3,
        kept: k3.ix.length, copies: k3.copies.length, flatHidden: flatHidden(), s: s3 };
      R.chk.csOnce = gs && mk3 && k3.ix.length === openN && k3.copies.length > k3.ix.length && !!s3 && s3.head === headFor(openN)
        && s3.inf['With a value'] === String(openN);
      // a row kept in two groups, one copy hidden (as a group a summary condition hides marks its own rows) - its first, then
      // its last: still counted, by the other
      var byIx = Object.create(null), two = null;
      k3.copies.forEach(function (tr) { var i = ixOf(tr); (byIx[i] = byIx[i] || []).push(tr); });
      Object.keys(byIx).some(function (i) { if (byIx[i].length > 1) { two = byIx[i]; return true; } return false; });
      function withHidden(tr) {
        if (tr) tr.classList.add('search-hidden');
        try { return statsG('V_STATUS'); } finally { if (tr) tr.classList.remove('search-hidden'); }
      }
      var s4 = two ? withHidden(two[0]) : null, s5 = two ? withHidden(two[two.length - 1]) : null;
      R.info.csShownCopy = { row: two ? ixOf(two[0]) : null, copies: two ? two.length : 0, first: s4, last: s5 };
      R.chk.csShownCopy = !!two && [s4, s5].every(function (s) { return !!s && s.head === headFor(openN) && s.inf['With a value'] === String(openN); });
    },
    // ---- (2026-10-27, copymenu; the user: "The 3 copy menus can be combined into one copy menu (value, column name, distinct
    // values) in the right click menus"; they chose This row, then Link to this view in place of For SQL) ONE Copy list: on a
    // cell, in its place, This value, This row, Column name, Distinct values (its delimiters), Link to this view (a saved
    // report); on a heading where Copy distinct values was; an item alone keeps its own name (a '#' cell on an unsaved
    // report: Copy this row; Clipboard hidden: Copy column name)
    mcopym: async function () {
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function note(el) { var x = el && el.querySelector('.pnb-hm-note'); return x ? x.textContent : ''; }
      function isList(el) { return !!el && el.getAttribute('aria-haspopup') === 'menu'; }
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function cellAt(name, i) { var t = fth(name), tr = visTrs()[i || 0]; return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function flatHeads() { return document.querySelectorAll('#tableHeader > th'); }
      function distinctOf(name) {
        var seen = [], set = Object.create(null);
        visTrs().forEach(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1], v = r ? r[name] : null; if (v != null && v !== '' && !set[v]) { set[v] = 1; seen.push(String(v)); } });
        return seen;
      }
      // a cell: Filter to, Exclude, then Copy - its list This value, This row, Column name, Distinct values
      var c0 = cellAt('V_NAME', 1), tr0 = c0 ? c0.closest('tr') : null;
      closeMenu(); rclick(c0);
      var a0 = acts(), cp = item('copyMenu');
      R.info.cell = a0;
      R.chk.cmCell = !!cp && lab(cp) === 'Copy' && isList(cp) && a0[0] === 'filterMenu' && a0[1] === 'copyMenu'   // (2026-10-27, fltmenu) the Filter list first
        && ['cellCopy', 'copyRow', 'copyName', 'copy'].every(function (x) { return a0.indexOf(x) < 0; }) && a0.indexOf('sortAsc') > 1;
      sub('copyMenu'); await sleep(100);
      var l0 = subActs(), n0 = subLabels(), sp0 = subPanel();
      R.info.list = [l0, n0];
      // (2026-10-27, cpsplit; the user) the value copy named by the value itself (cut to 28, an empty one (blank)),
      // This entire row, Distinct column values
      var v0 = c0 ? c0.innerText.replace(/\s+/g, ' ').trim() : '', v0l = v0 === '' ? '(blank)' : (v0.length > 28 ? v0.slice(0, 27) + '...' : v0);
      R.chk.cmList = l0.join() === 'cellCopy,copyName,copyRow,copy' && n0.join() === [v0l, 'V_NAME', 'This entire row', 'Distinct column values'].join()   // (2026-10-27, fltmenu) [column name] above This entire row
        && isList(item('copy')) && !isList(item('copyRow')) && !!sp0 && sp0.getAttribute('aria-label') === 'Copy';
      closeMenu();
      // This value: the text the cell shows
      await choose(c0, 'cellCopy');
      R.chk.cmValue = !!c0 && lastClip() === c0.innerText.trim();
      // This row: each shown column, "Name: value", one per line, in the table's order ('#' aside)
      var w0 = tr0 ? rowWant(tr0, flatHeads()) : [];
      await choose(c0, 'copyRow');
      R.info.row = { got: lastClip(), want: w0.join('\n'), toast: lastToast() };
      R.chk.cmRow = w0.length === 6 && lastClip() === w0.join('\n') && /Copied the row \(6 columns\)/.test(lastToast());
      // a column hidden is left out; one shown again comes in, at its place
      var lay = A().layout();
      lay.cols.forEach(function (c) { if (c.colName === 'V_DATE') c.visible = false; if (c.colName === 'H_GROUP') c.visible = true; });
      A().applyLayout(lay); await sleep(500);
      var c1 = cellAt('V_NAME', 2), tr1 = c1 ? c1.closest('tr') : null, w1 = tr1 ? rowWant(tr1, flatHeads()) : [];
      await choose(c1, 'copyRow');
      var got1 = lastClip() || '';
      R.info.rowLayout = { got: got1, want: w1.join('\n') };
      R.chk.cmRowLayout = w1.length === 6 && got1 === w1.join('\n') && got1.indexOf('V_DATE:') < 0 && got1.indexOf('H_GROUP:') >= 0;
      lay = A().layout();
      lay.cols.forEach(function (c) { if (c.colName === 'V_DATE') c.visible = true; if (c.colName === 'H_GROUP') c.visible = false; });
      A().applyLayout(lay); await sleep(500);
      // a value of several lines goes on under its name, indented
      var c2 = cellAt('V_NAME', 3), keep2 = c2 ? c2.innerHTML : '';
      if (c2) c2.innerHTML = 'Line one<br>Line two';
      await choose(c2, 'copyRow');
      var got2 = lastClip() || '';
      if (c2) c2.innerHTML = keep2;
      R.info.rowLines = got2;
      R.chk.cmRowLines = got2.indexOf('V_NAME: Line one\n  Line two\n') >= 0;
      // a heading: Copy where Copy distinct values was (after the layout tools, before Calculated column), its list Column
      // name and Distinct values
      closeMenu(); rclick(fth('V_STATUS'));
      var a3 = acts(), cpi = a3.indexOf('copyMenu');
      R.info.head = a3;
      R.chk.cmHead = cpi > 0 && a3[cpi + 1] === 'filter' && cpi < a3.indexOf('stats') && cpi < a3.indexOf('hide')   // (copymenu 3) right above Filter by value...
        && ['cellCopy', 'copyRow', 'copyName', 'copy'].every(function (x) { return a3.indexOf(x) < 0; });
      sub('copyMenu'); await sleep(100);
      R.info.headList = subActs();
      R.chk.cmHeadList = subActs().join() === 'copyName,copy';
      closeMenu();
      await choose(fth('V_STATUS'), 'copyName');
      R.chk.cmName = lastClip() === 'V_STATUS';
      // (copymenu 2: the user took For SQL out) Distinct values: the delimiters, then Other... - no For SQL
      closeMenu(); rclick(fth('V_STATUS'));
      var oth = reach('copy-other'), dl = subActs();
      R.info.distinct = dl;
      R.chk.cmDistinct = !!oth && dl[dl.length - 1] === 'copy-other' && dl.indexOf('copy-sql') < 0
        && ['copy-space', 'copy-comma', 'copy-semicolon', 'copy-pipe', 'copy-tab', 'copy-newline'].every(function (a) { return dl.indexOf(a) >= 0; });
      closeMenu();
      // the report hiding Clipboard: a cell's Copy keeps This value, This row and Column name, no Distinct values; a heading's
      // Column name alone, by its own name
      var a5 = [], l5 = [], a6 = [], n6 = null;
      document.body.classList.add('restrict-clipboard');
      try {
        closeMenu(); rclick(c0); a5 = acts(); sub('copyMenu'); await sleep(100); l5 = subActs(); closeMenu();
        rclick(fth('V_NAME')); a6 = acts(); n6 = item('copyName') ? lab(item('copyName')) : null; closeMenu();
      } finally { document.body.classList.remove('restrict-clipboard'); }
      R.info.clipOff = { cell: a5, list: l5, head: a6, name: n6 };
      R.chk.cmClipOff = a5[1] === 'copyMenu' && l5.join() === 'cellCopy,copyName,copyRow' && a6.indexOf('copyMenu') < 0 && a6.indexOf('copy') < 0 && n6 === 'Copy column name';
      // (copymenu 2; the user: "replace with 'Link to this view', with the tooltip explaining") Link to this view: last in the
      // list after a separator, where the page can make a view link (main.js PenumbraViewLink: a saved report - this harness has
      // no report id, so none by default); its title says what the link carries; it runs the page's own copy (Copy's Copy a link
      // to this view); on a heading and on a '#' cell too (there with This row: a list, no longer the item alone)
      closeMenu(); rclick(c0); sub('copyMenu'); await sleep(100);
      var vl0 = subActs();
      closeMenu();
      R.chk.cmViewLinkNone = vl0.length > 0 && vl0.indexOf('copyViewLink') < 0;
      var VL = window.PenumbraViewLink, vlKeep = VL ? { av: VL.available, cp: VL.copy } : null, vlCalls = 0, vlList = [], vlTitle = '', vlLab = '', vlSep = false, vlHead = [], vlNum = [];
      if (VL) { VL.available = function () { return true; }; VL.copy = function () { vlCalls++; return Promise.resolve({}); }; }
      try {
        closeMenu(); rclick(c0); sub('copyMenu'); await sleep(100);
        vlList = subActs();
        var vli = item('copyViewLink');
        vlTitle = vli ? (vli.getAttribute('title') || '') : ''; vlLab = lab(vli);
        vlSep = !!vli && !!vli.previousElementSibling && vli.previousElementSibling.classList.contains('pnb-hm-sep');
        if (vli) vli.click();
        await sleep(300);
        closeMenu(); rclick(fth('V_STATUS')); sub('copyMenu'); await sleep(100); vlHead = subActs(); closeMenu();
        var trv = visTrs()[6]; rclick(trv ? trv.cells[0] : null); vlNum = acts(); closeMenu();
      } finally { if (VL && vlKeep) { VL.available = vlKeep.av; VL.copy = vlKeep.cp; } }
      R.info.viewLink = { list: vlList, label: vlLab, sep: vlSep, title: vlTitle, calls: vlCalls, head: vlHead, num: vlNum };
      // (fltmenu, 5eae534) the column's name sits above This entire row
      R.chk.cmViewLink = vlList.join() === 'cellCopy,copyName,copyRow,copy,copyViewLink' && vlSep && vlLab === 'Link to this view'
        && /reopens this report as you see it now/.test(vlTitle) && /It carries no rows/.test(vlTitle) && vlCalls === 1
        && vlHead.join() === 'copyName,copy,copyViewLink' && vlNum.indexOf('copyMenu') >= 0 && vlNum.indexOf('copyRow') < 0;
      // (copymenu 3; the user: "Add a 'Copy' static header in the flyover menu so everything below makes more instant sense",
      // "When right clicking headers, move the copy menu to be above the filter to value item") the Copy list opens under a
      // static heading, Copy (no act: the keys and the palette pass it), on a cell and on a heading; a heading's Copy sits right
      // above Filter by value... (a column without it: where it would be, after the sorts); a cell's Filter and Copy lead its menu
      var firstRow = function () { var p = subPanel(), f = p ? p.firstElementChild : null; return f ? [f.className, f.getAttribute('role') || '', f.textContent.trim(), f.getAttribute('data-act') || ''] : []; };
      var isHead = function (r) { return r.length === 4 && /(^| )pnb-hm-head( |$)/.test(r[0]) && r[1] === 'presentation' && r[2] === 'Copy' && r[3] === ''; };
      var beforeOk = ['sortAsc', 'sortDesc', 'thenAsc', 'thenDesc', 'sortClear', 'about'];
      // (the review) the list's first item, not its heading, level with Copy: the pointer moving across lands on an item
      var alignOf = function () { var sp = subPanel(), it = item('copyMenu'), fi = sp ? sp.querySelector('.pnb-hm-item') : null, hd = sp ? sp.querySelector('.pnb-hm-head') : null;
        if (!sp || !it || !fi || !hd) { return null; } var a = it.getBoundingClientRect(), b = fi.getBoundingClientRect(), c = hd.getBoundingClientRect(); return [Math.round(a.top), Math.round(b.top), Math.round(c.top), Math.round(c.bottom)]; };
      var aligned = function (v) { return !!v && Math.abs(v[1] - v[0]) <= 3 && v[3] <= v[1] + 1 && v[2] < v[0]; };
      closeMenu(); rclick(c0); var hc0 = acts(); sub('copyMenu'); await sleep(100);
      var hcRow = firstRow(), hcActs = subActs(), hcAlign = alignOf(); closeMenu();
      rclick(fth('V_STATUS')); var hh = acts(); sub('copyMenu'); await sleep(100);
      var hhRow = firstRow(), hhAlign = alignOf(); closeMenu();
      rclick(fth('H_JSON')); var hn = acts(); closeMenu();
      R.info.copyHead = { cellTop: hc0, cellRow: hcRow, cellList: hcActs, cellAlign: hcAlign, headTop: hh, headRow: hhRow, headAlign: hhAlign, nestTop: hn };
      R.chk.cmHeadAlign = aligned(hcAlign) && aligned(hhAlign);
      var hhAt = hh.indexOf('copyMenu'), hnAt = hn.indexOf('copyName');
      R.chk.cmHeadRow = isHead(hcRow) && hcActs[0] === 'cellCopy' && isHead(hhRow);
      R.chk.cmHeadPlace = hhAt > 0 && hh[hhAt + 1] === 'filter' && beforeOk.indexOf(hh[hhAt - 1]) >= 0 && hc0[0] === 'filterMenu' && hc0[1] === 'copyMenu';
      R.chk.cmHeadNoFilter = hn.indexOf('filter') < 0 && hnAt > 0 && beforeOk.indexOf(hn[hnAt - 1]) >= 0;
      // a '#' cell: This row alone, by its own name; the '#' heading: no copy at all
      var trn = visTrs()[4], num = trn ? trn.cells[0] : null;
      closeMenu(); rclick(num);
      var a7 = acts(), r7 = item('copyRow'), w7 = trn ? rowWant(trn, flatHeads()) : [];
      R.info.num = { acts: a7, label: lab(r7) };
      var ok7 = !!r7 && lab(r7) === 'Copy this row' && !isList(r7) && a7.indexOf('copyMenu') < 0;
      if (r7) r7.click();
      await sleep(400);
      R.chk.cmNumRow = ok7 && w7.length === 6 && lastClip() === w7.join('\n');
      closeMenu(); rclick(document.querySelector('#tableHeader th[data-column="#"]'));
      var a8 = acts();
      R.chk.cmNumHead = !!menu() && ['copyMenu', 'copyRow', 'copyName', 'copy', 'cellCopy'].every(function (x) { return a8.indexOf(x) < 0; });
      closeMenu();
      // from the keyboard: the cell's menu, down to Copy, ArrowRight opens its list on This value, Enter copies it
      var c9 = cellAt('V_NAME', 5);
      closeMenu(); rclick(c9, true);
      await sleep(80);
      function key(k) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      var steps = 0;
      while (document.activeElement && document.activeElement.getAttribute('data-act') !== 'copyMenu' && steps < 8) { key('ArrowDown'); steps++; await sleep(30); }
      var onCopy = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'copyMenu';
      key('ArrowRight'); await sleep(150);
      var onVal = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'cellCopy';
      var nB = window.__clip.length;
      key('Enter'); await sleep(450);
      R.info.kbd = { steps: steps, onCopy: onCopy, onVal: onVal, clips: window.__clip.length - nB };
      R.chk.cmKbd = onCopy && onVal && window.__clip.length === nB + 1 && !!c9 && lastClip() === c9.innerText.trim();
      closeMenu();
      // a nested table's sub-cell: Copy with This value (the sub-cell's), This row (the row it sits in), Column name - no
      // Distinct values; the row's line for the nested column: its name, then each row of its table, "KEY: value, ..."
      lay = A().layout(); lay.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; }); A().applyLayout(lay); await sleep(600);
      var FX = window.__rowsFixture, jid = fth('H_JSON').getAttribute('data-column'), jtd = null;
      visTrs().some(function (tr) { var td = tr.querySelector('td[data-column="' + jid + '"]'); if (td && td.querySelector('.nested-json-row:not(.nested-total-row) .nested-json-cell')) { jtd = td; return true; } return false; });
      var subc = jtd ? jtd.querySelector('.nested-json-row:not(.nested-total-row) .nested-json-cell') : null;
      closeMenu(); rclick(subc);
      var a10 = acts(); sub('copyMenu'); await sleep(100);
      var l10 = subActs(); closeMenu();
      R.info.nested = { acts: a10, list: l10 };
      R.chk.cmNestList = !!subc && a10.indexOf('copyMenu') >= 0 && l10.join() === 'cellCopy,copyName,copyRow,copyNestedTable';   // (2026-10-27, fltmenu)
      var jtr = jtd ? jtd.closest('tr') : null, jr = jtr ? FX[parseInt(jtr.cells[0].textContent, 10) - 1] : null;
      var arr = (jr && jr.H_JSON) ? JSON.parse(jr.H_JSON.substring(6)) : [], ks = arr.length ? Object.keys(arr[0]).filter(function (x) { return x !== '__PNBDIFF'; }) : [];
      var wantJ = 'H_JSON:' + arr.map(function (o) { return '\n  ' + ks.map(function (x) { return x + ': ' + (o[x] == null ? '' : String(o[x]).trim()); }).join(', '); }).join('');
      await choose(subc, 'copyRow');
      var gotJ = lastClip() || '';
      R.info.nestRow = { got: gotJ.slice(0, 500), want: wantJ.slice(0, 500) };
      R.chk.cmNestRow = arr.length > 0 && (gotJ + '\n').indexOf(wantJ + '\n') >= 0;
      // a nested column's own list (Nested columns): its delimiters, then Other... - no For SQL (copymenu 2)
      closeMenu(); rclick(fth('H_JSON'));
      if (isList(item('nestcol-2'))) sub('nestcol-2');
      if (isList(item('nestcopy-2'))) sub('nestcopy-2');
      await sleep(100);
      var nsl = subActs();
      R.info.nestList = nsl;
      R.chk.cmNestNoSql = nsl.length > 0 && nsl[nsl.length - 1] === 'nestcopy-2-other' && nsl.indexOf('nestcopy-2-sql') < 0;
      closeMenu();
      // a journal toggle's line reads Yes or No; Notes come along only where the report puts notes in copies
      var P = window.Penumbra;
      if (typeof P.journalPaintFor === 'function') {
        window._penumbraJournalKeyColumns = ['V_ID']; window._penumbraToggleState = { k1: {} }; window._penumbraRowNoteCounts = {};
        P.journalPaintFor([{ key: 'k1', label: 'Done' }], true);
        await sleep(300);
        var tgd = document.querySelector('#resultsTable tbody tr td.journal-toggle-col'), tgr = tgd ? tgd.closest('tr') : null;
        var box = tgd ? tgd.querySelector('.journal-toggle-box') : null, nt = tgr ? tgr.querySelector('td.journal-notes-col') : null;
        var tth = document.querySelector('#tableHeader th[data-column="__JOURNAL_TOGGLE__k1"]'), nth = document.querySelector('#tableHeader th[data-column="__JOURNAL_NOTES"]');
        var vtd = tgr ? tgr.querySelector('td[data-column="1"]') : null, outNotes = nt ? P.journalExportCell(nt) : 'n/a';
        var tl = tth ? headLabel(tth) : 'Done', nl = nth ? headLabel(nth) : 'Notes';
        var was = box ? box.getAttribute('aria-checked') : null;
        if (box) box.setAttribute('aria-checked', 'false');
        await choose(vtd, 'copyRow');
        var gNo = '\n' + (lastClip() || '') + '\n';
        if (box) box.setAttribute('aria-checked', 'true');
        await choose(vtd, 'copyRow');
        var gYes = '\n' + (lastClip() || '') + '\n';
        if (box && was !== null) box.setAttribute('aria-checked', was);
        R.info.jrnRow = { no: gNo.slice(0, 300), yes: gYes.slice(0, 300), notesOut: outNotes, labels: [tl, nl] };
        R.chk.cmJournal = !!box && gNo.indexOf('\n' + tl + ': No\n') >= 0 && gYes.indexOf('\n' + tl + ': Yes\n') >= 0
          && (outNotes === null ? gNo.indexOf('\n' + nl + ':') < 0 : gNo.indexOf('\n' + nl + ': ') >= 0);
      } else { R.info.jrnRow = 'no journalPaintFor'; }
    },
    // (2026-10-27, fltmenu) a cell's Filter list (Filter to, Exclude, Filter by value..., At least / At most, Click to filter),
    // a heading's kept flat; Highlight... gone; Copy's [column name] before This entire row, This nested table, Distinct column groups
    // (2026-11-02, cfsplit 2) a list column's Split by ; in the cell menu's Filter list, under Click to filter while that is
    // on. V_NAME ("Alpha Bravo" here) is a list its Group by splits at the space; V_STATUS is no list.
    msplit: async function () {
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function cellAt(name, i) { var t = fth(name), tr = visTrs()[i || 0]; return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function colopt() { return prefs().colopt || {}; }
      function list(name) {
        closeMenu(); rclick(cellAt(name, 2)); sub('filterMenu');
        var it = item('clickSplit'), lb = it ? it.querySelector('.pnb-hm-label') : null;
        var o = { acts: subActs(), split: it ? { label: lb ? lb.textContent : '', checked: it.getAttribute('aria-checked'), dis: it.getAttribute('aria-disabled') === 'true', title: it.getAttribute('title') || '' } : null };
        closeMenu(); return o;
      }
      SUBS.clickSplit = 'filterMenu';
      // Click to filter off: no Split by (nothing it could do yet)
      var l0 = list('V_NAME');
      R.chk.hiddenOff = l0.acts.indexOf('clickFilter') >= 0 && l0.acts.indexOf('clickSplit') < 0;
      // on: right under Click to filter, its separator named, unticked, its words naming Column options
      window.Penumbra.setColOpt('V_NAME', 'filter', true); await sleep(100);
      var l1 = list('V_NAME');
      R.chk.underFilter = !!l1.split && l1.acts.indexOf('clickSplit') === l1.acts.indexOf('clickFilter') + 1 && l1.split.label === 'Split by space'
        && l1.split.checked === 'false' && !l1.split.dis && /Column options/.test(l1.split.title);
      // a column that is no list: Click to filter alone
      window.Penumbra.setColOpt('V_STATUS', 'filter', true); await sleep(100);
      var lp = list('V_STATUS');
      R.chk.notPlain = lp.acts.indexOf('clickFilter') >= 0 && lp.acts.indexOf('clickSplit') < 0;
      window.Penumbra.setColOpt('V_STATUS', 'filter', false);
      // ticked: the column's pick (Column options' own), ticked in the list after, the toast says so, the cells split
      await choose(cellAt('V_NAME', 2), 'clickSplit');
      var t1 = lastToast(), c1 = colopt().V_NAME, l2 = list('V_NAME'), td1 = cellAt('V_NAME', 3);
      R.chk.ticks = !!c1 && c1.split === 'dspace' && c1.filter === true && !!l2.split && l2.split.checked === 'true' && /Split by space is on for/.test(t1)
        && !!td1 && td1.classList.contains('pnb-cflt-split');
      // ...and off again: the pick gone, the whole cell again
      await choose(cellAt('V_NAME', 2), 'clickSplit');
      var t2 = lastToast(), c2 = colopt().V_NAME, l3 = list('V_NAME'), td2 = cellAt('V_NAME', 3);
      R.chk.unticks = !(c2 && c2.split) && !!l3.split && l3.split.checked === 'false' && /Split by space is off for/.test(t2) && !!td2 && !td2.classList.contains('pnb-cflt-split');
      // Click to filter off: gone from the list, the pick kept for when it is back
      window.Penumbra.setColOpt('V_NAME', 'split', true);
      window.Penumbra.setColOpt('V_NAME', 'filter', false); await sleep(100);
      var l4 = list('V_NAME');
      R.chk.goneWithFilter = l4.acts.indexOf('clickSplit') < 0 && !!colopt().V_NAME && colopt().V_NAME.split === 'dspace';
      // the report's Click-to-Filter (every column): offered, ticked as the pick stands
      window.Penumbra.setColOpt('V_NAME', 'filterAll', true); await sleep(100);   // (2026-12-29, cfall)
      var l5 = null;
      try { l5 = list('V_NAME'); } finally { window.Penumbra.setColOpt('V_NAME', 'filterAll', false); }
      R.chk.forced = !!l5 && !!l5.split && l5.split.checked === 'true' && !l5.split.dis;
      window.Penumbra.setColOpt('V_NAME', 'split', false);
      R.info = { l0: l0, l1: l1, lp: lp, l2: l2, l3: l3, l4: l4, l5: l5, t1: t1, t2: t2, c1: c1, c2: c2 };
    },
    // (2026-11-02, cfsplit 3) Filter by value's Split by ; tab on a list column (mk_harness: V_NAME a semicolon list here)
    mfvsplit: async function () {
      function panelEl() { return document.getElementById('pnbHeadPanel'); }
      function visRows() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).length; }
      function rowsP() { var p = panelEl(); return p ? Array.prototype.slice.call(p.querySelectorAll('.pnb-hp-row')) : []; }
      function labels() { return rowsP().map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }); }
      function counts() { return rowsP().map(function (r) { return +r.querySelector('.pnb-hp-n').textContent.replace(/,/g, ''); }); }
      function ticked() { return rowsP().filter(function (r) { return r.querySelector('input').checked; }).map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }); }
      function tab(m) { var p = panelEl(); return p ? p.querySelector('[data-hp="mode-' + m + '"]') : null; }
      function sel(m) { var t = tab(m); return !!t && t.getAttribute('aria-selected') === 'true'; }
      function btn(h) { var p = panelEl(); return p ? p.querySelector('[data-hp="' + h + '"]') : null; }
      function press(h) { var b = btn(h); if (b && !b.disabled) b.click(); }
      function tick(names) {
        rowsP().forEach(function (r) {
          var cb = r.querySelector('input'), on = names.indexOf(r.querySelector('.pnb-hp-v').textContent) >= 0;
          if (cb.checked !== on) { cb.checked = on; cb.dispatchEvent(new Event('change', { bubbles: true })); }
        });
      }
      async function openFv(name) { closeMenu(); rclick(fth(name)); if (item('filter')) item('filter').click(); await sleep(300); return panelEl(); }
      async function toTab(m) { var t = tab(m); if (t) t.click(); await sleep(100); }
      function key(k) { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      function parts(s) { return String(s).split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
      function listing(names, rows) { return (rows || window.__rowsFixture).filter(function (r) { var p = parts(r.V_NAME); return names.some(function (n) { return p.indexOf(n) >= 0; }); }).length; }
      var FS = window.PenumbraTiles && window.PenumbraTiles.strip;
      function cond(names) { return (FS && FS.itemCond) ? FS.itemCond('V_NAME', 'dsemi', names) : '(no strip lib)'; }
      function box(t) { var s = document.getElementById('tableSearch'); s.value = t; if (typeof window.runTableSearch === 'function') window.runTableSearch(); else $(s).trigger('input'); }
      // a list column: Values and Split by ; (no Ranges), the split tab open first (a long list of whole lists, nothing picked)
      var p0 = await openFv('V_NAME');
      var tabs0 = p0 ? Array.prototype.map.call(p0.querySelectorAll('.pnb-hp-mode'), function (b) { return b.textContent; }) : [];
      R.chk.tabs = tabs0.join() === 'Values,Split by ;' && sel('items') && !!btn('find') && btn('find').style.display !== 'none';
      // each value its lists hold, once, a-z, with the rows listing it; all of them ticked (no pick yet)
      var want = {};
      window.__rowsFixture.forEach(function (r) { var seen = {}; parts(r.V_NAME).forEach(function (x) { if (!seen[x]) { seen[x] = 1; want[x] = (want[x] || 0) + 1; } }); });
      var wl = Object.keys(want).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); });
      R.chk.itemsList = labels().join('|') === wl.join('|') && counts().join() === wl.map(function (k) { return want[k]; }).join() && ticked().length === wl.length;
      // Apply two of them: the rows whose list holds either (the list-item condition a card's chip writes)
      tick(['Kim, Min', 'Smith, Jo']); press('apply'); await sleep(500);
      R.chk.itemsApply = searchVal() === cond(['Kim, Min', 'Smith, Jo']) && visRows() === listing(['Kim, Min', 'Smith, Jo']) && !panelEl();
      // reopened: on the split tab, those two ticked, Clear filter offered
      await openFv('V_NAME');
      R.chk.itemsReopen = sel('items') && ticked().join('|') === 'Kim, Min|Smith, Jo' && !!btn('clear');
      // the Values tab's pick replaces the lists' (one condition a column)
      await toTab('values');
      var wv = labels()[0];
      tick([wv]); press('apply'); await sleep(500);
      var s1 = searchVal();
      R.chk.valuesReplace = /^V_NAME = \/\^\(\?:/.test(s1) && s1.indexOf('(?:^|;)') < 0 && visRows() === window.__rowsFixture.filter(function (r) { return r.V_NAME === wv; }).length;
      // ...and the other way round: the dialog opens on Values (the box picks from it), the lists' pick replaces it
      await openFv('V_NAME');
      var opensValues = sel('values');
      await toTab('items');
      tick(['Lund, Ola']); press('apply'); await sleep(500);
      var s2 = searchVal();
      R.chk.itemsReplace = opensValues && s2 === cond(['Lund, Ola']) && visRows() === listing(['Lund, Ola']);
      // the counts are under the rest of the filter: another column's condition narrows them
      box('V_STATUS = //Open//'); await sleep(500);
      await openFv('V_NAME');
      var openRows = window.__rowsFixture.filter(function (r) { return r.V_STATUS === 'Open'; }), lw = labels(), cw = counts();
      R.chk.countsOther = sel('items') && lw.length > 0 && lw.every(function (l, i) { return cw[i] === listing([l], openRows); }) && cw.some(function (c, i) { return c < want[lw[i]]; });
      // Clear filter takes the lists' pick away; the other column's condition stays
      tick(['Berg, Lena']); press('apply'); await sleep(500);
      await openFv('V_NAME');
      var cl = btn('clear'); if (cl) cl.click(); await sleep(500);
      R.chk.itemsClear = !!cl && searchVal() === 'V_STATUS = //Open//';
      // a column that is no list: no tabs
      await openFv('V_STATUS');
      R.chk.plainNoTab = !!panelEl() && !panelEl().querySelector('.pnb-hp-mode');
      key('Escape'); await sleep(100);
      box(''); await sleep(300);
      R.info = { tabs: tabs0, want: wl, s1: s1, s2: s2, counts: cw, labels: lw };
    },
    // (cfsplit 3) ...a space list (the fixture's own V_NAME, "Alpha Bravo"): its Split by space tab is offered, Values opens first;
    // a pick made there reopens on it (the pick alone: a space list never opens there first)
    mfvspace: async function () {
      closeMenu(); rclick(fth('V_NAME')); if (item('filter')) item('filter').click(); await sleep(300);
      var p = document.getElementById('pnbHeadPanel'), tabs = p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hp-mode'), function (b) { return b.textContent; }) : [];
      var vs = p && p.querySelector('[data-hp="mode-values"]');
      R.chk.spaceNotFirst = tabs.join() === 'Values,Split by space' && !!vs && vs.getAttribute('aria-selected') === 'true';
      var it = p && p.querySelector('[data-hp="mode-items"]');
      if (it) { it.click(); await sleep(100); }
      var rws = p ? Array.prototype.slice.call(p.querySelectorAll('.pnb-hp-row')) : [], first = rws[0] ? rws[0].querySelector('.pnb-hp-v').textContent : '';
      rws.forEach(function (r, i) { var cb = r.querySelector('input'); if (cb.checked !== (i === 0)) { cb.checked = (i === 0); cb.dispatchEvent(new Event('change', { bubbles: true })); } });
      var ap = p && p.querySelector('[data-hp="apply"]');
      if (it && ap && !ap.disabled) { ap.click(); await sleep(500); }
      closeMenu(); rclick(fth('V_NAME')); if (item('filter')) item('filter').click(); await sleep(300);
      var p2 = document.getElementById('pnbHeadPanel'), it2 = p2 && p2.querySelector('[data-hp="mode-items"]');
      var tk = p2 ? Array.prototype.filter.call(p2.querySelectorAll('.pnb-hp-row'), function (r) { return r.querySelector('input').checked; }).map(function (r) { return r.querySelector('.pnb-hp-v').textContent; }) : [];
      R.chk.spaceReopen = !!first && !!it2 && it2.getAttribute('aria-selected') === 'true' && tk.join('|') === first;
      R.info = { tabs: tabs, first: first, ticked: tk, box: document.getElementById('tableSearch').value };
    },
    // (cfsplit 4; the user: "In card detailed mode and table mode, right clicking on a split item does not offer filter or copy
    // of just that item") a right-click on one value of a cell listing several (V_NAME the mfvsplit ; lists): Filter to /
    // Exclude it alone and its Copy first, the cell's own after; a second value adds; none on the separator, on a cell of one
    // value, from the keyboard, on a plain column
    mitem: async function () {
      SUBS.itemFilter = 'filterMenu'; SUBS.itemExclude = 'filterMenu'; SUBS.itemCopy = 'copyMenu';
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function tdOf(tr, name) { var t = fth(name); return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function parts(s) { return String(s).split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
      function distinct(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
      function listing(names, rows) { return (rows || window.__rowsFixture).filter(function (r) { var p = parts(r.V_NAME); return names.some(function (n) { return p.indexOf(n) >= 0; }); }).length; }
      var FS = window.PenumbraTiles && window.PenumbraTiles.strip;
      function cond(names, ex) { return (FS && FS.itemCond) ? FS.itemCond('V_NAME', 'dsemi', names, !!ex) : '(no strip lib)'; }
      function box(t) { var s = document.getElementById('tableSearch'); s.value = t; if (typeof window.runTableSearch === 'function') window.runTableSearch(); else $(s).trigger('input'); }
      // the middle of [s, e) of a cell's text (its first box)
      function mid(td, s, e) {
        var w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), n, at = 0, r = document.createRange(), on = false, done = false;
        while (!done && (n = w.nextNode())) { var L = n.nodeValue.length; if (!on && s <= at + L) { r.setStart(n, s - at); on = true; } if (on && e <= at + L) { r.setEnd(n, e - at); done = true; } at += L; }
        var b = done ? r.getClientRects()[0] : null;
        return b ? { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) } : null;
      }
      function valueAt(td, v) { var i = td ? td.textContent.indexOf(v) : -1; return i < 0 ? null : mid(td, i, i + v.length); }
      function rclickAt(td, pt, kbd) { closeMenu(); return !td.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: kbd ? 0 : 2, clientX: pt ? pt.x : 0, clientY: pt ? pt.y : 0 })); }
      async function lists(td, pt, kbd) {
        var o = { f: [], fl: [], c: [], cl: [] };
        rclickAt(td, pt, kbd); await sleep(60);
        if (item('filterMenu') && sub('filterMenu')) { await sleep(60); o.f = subActs(); o.fl = subLabels(); }
        rclickAt(td, pt, kbd); await sleep(60);
        if (item('copyMenu') && sub('copyMenu')) { await sleep(60); o.c = subActs(); o.cl = subLabels(); }
        closeMenu(); return o;
      }
      async function run(td, pt, act) { rclickAt(td, pt); await sleep(60); var it = reach(act); if (it) { it.click(); await sleep(500); } return !!it; }
      // a cell listing three names, its second one
      var tr3 = visTrs().filter(function (tr) { var c = tdOf(tr, 'V_NAME'); return c && distinct(parts(c.textContent)).length === 3; })[0];
      var c3 = tdOf(tr3, 'V_NAME'), p3 = c3 ? distinct(parts(c3.textContent)) : [], v = p3[1], pt = c3 ? valueAt(c3, v) : null;
      var L = c3 ? await lists(c3, pt) : { f: [], fl: [], c: [], cl: [] };
      R.info.lists = L; R.info.v = v; R.info.pt = pt;
      R.chk.itemMenu = !!v && L.f.slice(0, 4).join() === 'itemFilter,itemExclude,cellFilter,cellExclude' && L.fl[0] === 'Filter to "' + v + '"' && L.fl[1] === 'Exclude "' + v + '"';
      R.chk.itemCopyFirst = L.c.slice(0, 2).join() === 'itemCopy,cellCopy' && L.cl[0] === v;
      // Filter to it: the rows whose list holds it (the list-item condition a chip writes)
      if (c3) await run(c3, pt, 'itemFilter');
      var s1 = searchVal();
      R.chk.itemFilterRuns = !!v && s1 === cond([v]) && visTrs().length === listing([v]);
      // a second value, in another cell: added to the condition (the rows listing either)
      var tr4 = visTrs().filter(function (tr) { var c = tdOf(tr, 'V_NAME'), d = c ? distinct(parts(c.textContent)) : []; return d.length >= 2 && d.some(function (x) { return x !== v; }); })[0];
      var c4 = tdOf(tr4, 'V_NAME'), w = c4 ? distinct(parts(c4.textContent)).filter(function (x) { return x !== v; })[0] : null;
      if (c4 && w) await run(c4, valueAt(c4, w), 'itemFilter');
      var s2 = searchVal();
      R.chk.itemAdds = !!w && s2 === cond([v, w]) && visTrs().length === listing([v, w]);
      R.info.adds = { s1: s1, s2: s2, w: w, vis: visTrs().length, want: w ? listing([v, w]) : null };
      // Exclude it: the rows whose list does not hold it
      box(''); await sleep(400);
      c3 = tdOf(tr3, 'V_NAME'); pt = valueAt(c3, v);
      if (c3) await run(c3, pt, 'itemExclude');
      var s3 = searchVal(), vx = visTrs();
      R.chk.itemExcludeRuns = !!v && s3 === cond([v], true) && vx.length > 0 && vx.every(function (tr) { return parts(tdOf(tr, 'V_NAME').textContent).indexOf(v) < 0; });
      R.info.ex = { s3: s3, vis: vx.length };
      box(''); await sleep(400);
      // Copy it: the value alone
      c3 = tdOf(tr3, 'V_NAME'); pt = valueAt(c3, v);
      var nclip = window.__clip.length;
      if (c3) await run(c3, pt, 'itemCopy');
      await sleep(100);
      R.chk.itemCopyRuns = !!v && window.__clip.length === nclip + 1 && window.__clip[window.__clip.length - 1] === v;
      R.info.clip = window.__clip.slice(-2);
      // none: on the separator between two values; on a cell of one value (written twice); from the keyboard; a plain column
      c3 = tdOf(tr3, 'V_NAME');
      var si = c3 ? c3.textContent.indexOf(';') : -1, Ls = si >= 0 ? await lists(c3, mid(c3, si, si + 1)) : { f: ['x'], c: [] };
      R.chk.sepNone = si >= 0 && Ls.f.indexOf('itemFilter') < 0 && Ls.f.indexOf('cellFilter') === 0 && Ls.c.indexOf('itemCopy') < 0;
      var tr1 = visTrs().filter(function (tr) { var c = tdOf(tr, 'V_NAME'); return c && parts(c.textContent).length === 2 && distinct(parts(c.textContent)).length === 1; })[0];
      var c1 = tdOf(tr1, 'V_NAME'), L1 = c1 ? await lists(c1, valueAt(c1, parts(c1.textContent)[0])) : { f: ['x'], c: [] };
      R.chk.oneNone = !!c1 && L1.f.indexOf('itemFilter') < 0 && L1.f.indexOf('cellFilter') === 0 && L1.c.indexOf('itemCopy') < 0;
      var Lk = c3 ? await lists(c3, valueAt(c3, v), true) : { f: ['x'], c: [] };
      R.chk.kbdNone = !!c3 && Lk.f.indexOf('itemFilter') < 0 && Lk.f.indexOf('cellFilter') === 0 && Lk.c.indexOf('itemCopy') < 0;
      var cst = tdOf(tr3, 'V_STATUS'), Lp = cst ? await lists(cst, valueAt(cst, cst.textContent.trim())) : { f: ['x'], c: [] };
      R.chk.plainNone = !!cst && Lp.f.indexOf('itemFilter') < 0 && Lp.f.indexOf('cellFilter') === 0 && Lp.c.indexOf('itemCopy') < 0;
      R.info.none = { sep: Ls, one: L1, kbd: Lk, plain: Lp };
    },
    mfltm: async function () {
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function isList(el) { return !!el && el.getAttribute('aria-haspopup') === 'menu'; }
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function cellAt(name, i) { var t = fth(name), tr = visTrs()[i || 0]; return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function shownOf(td) { var s = td ? td.innerText.replace(/\s+/g, ' ').trim() : ''; return s === '' ? '(blank)' : (s.length > 28 ? s.slice(0, 27) + '...' : s); }
      function rng(col) { var b = A().filterBuckets(col); return b ? b.range : null; }
      function numOf(s) { var t = String(s).replace(/[$,\s]/g, ''); return parseFloat(t); }
      function sepBefore(act) { var p = subPanel(), it = p ? p.querySelector('[data-act="' + act + '"]') : null, prev = it ? it.previousElementSibling : null; return !!prev && prev.classList.contains('pnb-hm-sep'); }
      function clearBox() { var s = document.getElementById('tableSearch'); s.value = ''; if (typeof window.runTableSearch === 'function') window.runTableSearch(); else $(s).trigger('input'); }
      // a text cell: Filter (a list) first, then Copy; nothing of the list at the top level
      var c0 = cellAt('V_NAME', 1);
      closeMenu(); rclick(c0);
      var a0 = acts(), fm = item('filterMenu');
      R.info.cell = a0;
      R.chk.fmCell = !!fm && lab(fm) === 'Filter' && isList(fm) && a0[0] === 'filterMenu' && a0[1] === 'copyMenu'
        && ['cellFilter', 'cellExclude', 'filter', 'clickFilter'].every(function (x) { return a0.indexOf(x) < 0; });
      sub('filterMenu'); await sleep(100);
      var l0 = subActs(), n0 = subLabels();
      R.info.list = [l0, n0];
      var w0 = c0 ? c0.innerText.trim() : '', q0 = '"' + (w0.length > 28 ? w0.slice(0, 27) + '...' : w0) + '"';
      R.chk.fmList = l0.join() === 'cellFilter,cellExclude,filter,clickFilter' && n0.join() === ['Filter to ' + q0, 'Exclude ' + q0, 'Filter by value...', 'Click to filter'].join()
        && sepBefore('clickFilter') && !!subPanel() && subPanel().getAttribute('aria-label') === 'Filter';
      closeMenu();
      // Filter to and Filter by value... still run from the list
      SUBS.cellFilter = SUBS.cellExclude = SUBS.cellAtLeast = SUBS.cellAtMost = SUBS.clickFilter = 'filterMenu';
      await choose(c0, 'cellFilter');
      R.chk.fmFilterRuns = searchVal().indexOf('V_NAME') >= 0 && searchVal().indexOf(w0) >= 0;
      clearBox(); await sleep(400);
      // a number: At least / At most its value, shown as the cell shows it, after Filter by value...
      var c1 = cellAt('V_AMOUNT', 2);
      closeMenu(); rclick(c1); sub('filterMenu'); await sleep(100);
      var l1 = subActs(), n1 = subLabels();
      R.info.num = [l1, n1];
      R.chk.fmNumList = l1.join() === 'cellFilter,cellExclude,filter,cellAtLeast,cellAtMost,clickFilter'
        && n1[3] === 'At least ' + shownOf(c1) && n1[4] === 'At most ' + shownOf(c1);
      closeMenu();
      // At least: the column's low bound, the value itself; the rows left all hold at least it
      var x1 = c1 ? numOf(c1.innerText) : NaN;
      await choose(c1, 'cellAtLeast'); await sleep(300);
      var r1 = rng('V_AMOUNT'), vis1 = visTrs().map(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1]; return r ? numOf(r.V_AMOUNT) : NaN; });
      R.info.atLeast = { box: searchVal(), range: r1, x: x1, n: vis1.length };
      R.chk.fmAtLeast = isFinite(x1) && !!r1 && r1.min === x1 && r1.max === null && vis1.length > 0 && vis1.indexOf(x1) >= 0 && vis1.every(function (v) { return v >= x1; });
      // At most a bigger value keeps the low bound; At least one past the high bound takes it away
      var amts = visTrs().map(function (tr) { var td = tr.querySelector('td[data-column="' + fth('V_AMOUNT').getAttribute('data-column') + '"]'); return { td: td, v: td ? numOf(td.innerText) : NaN }; })
        .filter(function (o) { return isFinite(o.v); }).sort(function (a, b) { return a.v - b.v; });
      var hiC = amts.length > 2 ? amts[Math.floor(amts.length / 2)] : null;
      if (hiC) await choose(hiC.td, 'cellAtMost');
      await sleep(300);
      var r2 = rng('V_AMOUNT');
      R.info.keep = { range: r2, hi: hiC ? hiC.v : null };
      R.chk.fmKeepOther = !!hiC && hiC.v > x1 && !!r2 && r2.min === x1 && r2.max === hiC.v;
      var top = amts.length ? amts[amts.length - 1] : null;
      if (top) await choose(top.td, 'cellAtLeast');
      await sleep(300);
      var r3 = rng('V_AMOUNT');
      R.info.drop = { range: r3, top: top ? top.v : null };
      R.chk.fmDropOther = !!top && top.v > (hiC ? hiC.v : Infinity) && !!r3 && r3.min === top.v && r3.max === null;
      clearBox(); await sleep(400);
      // a date: On or after / On or before, its bound an ISO day
      var c4 = cellAt('V_DATE', 3);
      closeMenu(); rclick(c4); sub('filterMenu'); await sleep(100);
      var n4 = subLabels(), l4 = subActs(); closeMenu();
      var fx4 = c4 ? window.__rowsFixture[parseInt(c4.closest('tr').cells[0].textContent, 10) - 1] : null;
      var md = fx4 ? String(fx4.V_DATE).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/) : null, iso4 = md ? md[3] + '-' + ('0' + md[1]).slice(-2) + '-' + ('0' + md[2]).slice(-2) : null;
      await choose(c4, 'cellAtMost'); await sleep(300);
      var r4 = A().filterBuckets('V_DATE'), rg4 = r4 ? r4.range : null;
      R.info.date = { labels: n4, iso: iso4, range: rg4 };
      R.chk.fmDate = l4.indexOf('cellAtLeast') >= 0 && n4.indexOf('On or after ' + shownOf(c4)) >= 0 && n4.indexOf('On or before ' + shownOf(c4)) >= 0
        && !!iso4 && !!rg4 && rg4.max === iso4 && rg4.min === null;
      clearBox(); await sleep(400);
      // a text column has no bounds (fmList); a heading keeps Filter by value... on its own, no list, no Click to filter, no Highlight...
      closeMenu(); rclick(fth('V_AMOUNT'));
      var a5 = acts(), all5 = allItems().map(function (e) { return e.getAttribute('data-act'); });
      R.info.head = a5;
      R.chk.fmHead = a5.indexOf('filter') >= 0 && a5.indexOf('filterMenu') < 0 && all5.indexOf('clickFilter') < 0 && all5.indexOf('cellAtLeast') < 0;
      R.chk.fmNoHighlight = !!menu() && all5.indexOf('highlight') < 0 && a5.indexOf('options') >= 0;
      closeMenu(); rclick(c0);
      R.chk.fmNoHighlightCell = !!menu() && acts().indexOf('highlight') < 0;
      closeMenu();
      // Click to filter: Column options' Filter switch for the column - off, on (its cells click-filter), off again
      function cflt() { var td = cellAt('V_NAME', 4); return !!td && td.classList.contains('pnb-cflt'); }
      function cfItem() { closeMenu(); rclick(cellAt('V_NAME', 4)); sub('filterMenu'); var it = item('clickFilter'), o = it ? { checked: it.getAttribute('aria-checked'), dis: it.getAttribute('aria-disabled') === 'true', title: it.getAttribute('title') || '' } : null; closeMenu(); return o; }
      var off0 = cfItem(), cl0 = cflt();
      await choose(cellAt('V_NAME', 4), 'clickFilter'); await sleep(400);
      var on1 = cfItem(), cl1 = cflt(), t1 = lastToast();
      await choose(cellAt('V_NAME', 4), 'clickFilter'); await sleep(400);
      var off2 = cfItem(), cl2 = cflt();
      R.info.click = { off0: off0, on1: on1, off2: off2, cls: [cl0, cl1, cl2], toast: t1 };
      R.chk.fmClick = !!off0 && off0.checked === 'false' && !cl0 && !!on1 && on1.checked === 'true' && cl1 && /Click to filter is on for/.test(t1)
        && !!off2 && off2.checked === 'false' && !cl2 && /Column options/.test(off0.title);
      // the report's View Options Click to filter (every column): ticked, and no longer greyed (2026-12-29, cfall): one column can be turned off
      window.Penumbra.setColOpt('V_NAME', 'filterAll', true); await sleep(100);
      var forced = null;
      try { forced = cfItem(); } finally { window.Penumbra.setColOpt('V_NAME', 'filterAll', false); }
      R.chk.fmForced = !!forced && forced.checked === 'true' && !forced.dis;
      // inside a dashboard's frame: always on, ticked and greyed (2026-12-30, cfall)
      var via0 = window._penumbraUrlOverrides.via, par0 = window.parent, dash = null;
      window._penumbraUrlOverrides.via = 'dashboard test'; window.parent = {};
      try { dash = cfItem(); } finally { window.parent = par0; window._penumbraUrlOverrides.via = via0; }
      R.info.dash = dash;
      R.chk.fmDash = !!dash && dash.checked === 'true' && dash.dis;
      // Copy: the value, the column's name (named by itself), This entire row, Distinct column values
      closeMenu(); rclick(c0); sub('copyMenu'); await sleep(100);
      var l6 = subActs(), n6 = subLabels(); closeMenu();
      R.info.copy = [l6, n6];
      R.chk.fmCopyOrder = l6.slice(0, 4).join() === 'cellCopy,copyName,copyRow,copy' && n6[1] === 'V_NAME' && n6[2] === 'This entire row' && n6[3] === 'Distinct column values';
      await choose(c0, 'copyName');
      R.chk.fmCopyName = lastClip() === 'V_NAME';
      // a heading's Copy list: the name by itself too
      closeMenu(); rclick(fth('V_STATUS')); sub('copyMenu'); await sleep(100);
      var l7 = subActs(), n7 = subLabels(); closeMenu();
      R.info.headCopy = [l7, n7];
      R.chk.fmHeadName = l7[0] === 'copyName' && n7[0] === 'V_STATUS';
      // Distinct column groups on a date column: its groups (By Year...), each a delimiter list; the copy = the groups of the
      // rows kept, each once, in order
      closeMenu(); rclick(fth('V_DATE')); sub('copyMenu'); await sleep(100);
      var l8 = subActs(), gi = item('copyGroups');
      if (isList(gi)) sub('copyGroups');
      await sleep(100);
      var l9 = subActs();
      if (isList(item('copyGroup-year'))) sub('copyGroup-year');
      await sleep(100);
      var l10 = subActs(), dc = item('copyGroup-year-comma');
      if (dc) dc.click();
      await sleep(400);
      var yrs = [], ys = Object.create(null);
      visTrs().forEach(function (tr) { var r = window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1], m = r ? String(r.V_DATE).match(/(\d{4})/) : null; if (m && !ys[m[1]]) { ys[m[1]] = 1; yrs.push(m[1]); } });
      yrs.sort();
      R.info.groups = { copy: l8, groups: l9, delims: l10, got: lastClip(), want: yrs.join(','), toast: lastToast() };
      R.chk.fmGroupsList = l8[l8.length - 1] === 'copyGroups' && isList(gi) && lab(gi) === 'Distinct column groups' && l9.indexOf('copyGroup-year') >= 0 && l9.indexOf('copyGroup-month') >= 0
        && ['copyGroup-year-space', 'copyGroup-year-comma', 'copyGroup-year-newline'].every(function (a) { return l10.indexOf(a) >= 0; });
      R.chk.fmGroupsCopy = yrs.length > 1 && lastClip() === yrs.join(',') && /Copied \d+ distinct groups \(By Year\)/.test(lastToast());
      closeMenu();
      // a number column's ranges: the groups in order (each label's low end rising)
      closeMenu(); rclick(fth('V_AMOUNT'));
      var gl = reach('copyGroups'), nl = null;
      if (gl) { sub('copyGroups'); await sleep(100); var bins = subActs().filter(function (a) { return /^copyGroup-[a-z]+$/.test(a); }); if (bins.length) { sub(bins[0]); await sleep(100); nl = item(bins[0] + '-newline'); } }
      if (nl) nl.click();
      await sleep(400);
      var bl = (lastClip() || '').split('\n'), lows = bl.map(function (s) { var m = s.replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; });
      R.info.bins = { got: bl.slice(0, 8), want: typeof A().groupValues === 'function' ? A().groupValues('V_AMOUNT', 'V_AMOUNT:' + (nl ? nl.getAttribute('data-act').split('-')[1] : 'bin')) : null };   // (none on live: the control)
      R.chk.fmGroupsNum = !!nl && bl.length > 1 && lows.every(function (v, i) { return isFinite(v) && (i === 0 || v > lows[i - 1]); })
        && bl.join('|') === (R.info.bins.want || []).join('|');
      closeMenu();
      // a text column has none; (2026-11-05, the user's 10-27 rule: the Clipboard option hides only the Copy button) where
      // the report hides Clipboard, a date column's ARE offered - they copy straight to the clipboard, no Copy dialog
      closeMenu(); rclick(fth('V_STATUS'));
      var noTxt = allItems().every(function (e) { return e.getAttribute('data-act') !== 'copyGroups'; }); reach('copyName'); noTxt = noTxt && !item('copyGroups'); closeMenu();
      document.body.classList.add('restrict-clipboard');
      var clipKeeps = false;
      try { closeMenu(); rclick(fth('V_DATE')); reach('copyName'); clipKeeps = !!menu() && !!item('copyGroups'); closeMenu(); } finally { document.body.classList.remove('restrict-clipboard'); }
      R.chk.fmGroupsNone = noTxt && clipKeeps;
      // a nested table's sub-cell: Filter (Filter to, Click to filter), Copy with This nested table after This entire row
      var lay = A().layout(); lay.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; }); A().applyLayout(lay); await sleep(600);
      var FX = window.__rowsFixture, jid = fth('H_JSON').getAttribute('data-column'), jtd = null;
      visTrs().some(function (tr) { var td = tr.querySelector('td[data-column="' + jid + '"]'); if (td && td.querySelector('.nested-json-row:not(.nested-total-row) .nested-json-cell')) { jtd = td; return true; } return false; });
      var subc = jtd ? jtd.querySelector('.nested-json-row:not(.nested-total-row) .nested-json-cell') : null;
      closeMenu(); rclick(subc);
      var a11 = acts(); sub('filterMenu'); await sleep(100);
      var l11 = subActs(); closeMenu(); rclick(subc); sub('copyMenu'); await sleep(100);
      var l12 = subActs(); closeMenu();
      R.info.nested = { acts: a11, filter: l11, copy: l12 };
      R.chk.fmNestLists = !!subc && a11[0] === 'filterMenu' && l11.join() === 'cellFilter,cellExclude,clickFilter' && l12.join() === 'cellCopy,copyName,copyRow,copyNestedTable';
      SUBS.copyNestedTable = 'copyMenu';
      var jtr = jtd ? jtd.closest('tr') : null, jr = jtr ? FX[parseInt(jtr.cells[0].textContent, 10) - 1] : null;
      var arr = (jr && jr.H_JSON) ? JSON.parse(jr.H_JSON.substring(6)) : [], ks = arr.length ? Object.keys(arr[0]).filter(function (x) { return x !== '__PNBDIFF'; }) : [];
      var wantJ = arr.map(function (o) { return ks.map(function (x) { return x + ': ' + (o[x] == null ? '' : String(o[x]).trim()); }).join(', '); }).join('\n');
      await choose(subc, 'copyNestedTable');
      R.info.nestCopy = { got: (lastClip() || '').slice(0, 400), want: wantJ.slice(0, 400), toast: lastToast() };
      R.chk.fmNestCopy = arr.length > 0 && lastClip() === wantJ && /Copied the nested table \(\d+ rows?\)/.test(lastToast());
      // the cell around the table (no sub-cell): This nested table too
      var pad = jtd;
      closeMenu(); rclick(pad); sub('copyMenu'); await sleep(100);
      var l13 = subActs(); closeMenu();
      R.chk.fmNestPad = l13.indexOf('copyNestedTable') >= 0 && l13.indexOf('copyRow') >= 0;
      lay = A().layout(); lay.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = false; }); A().applyLayout(lay); await sleep(400);
      // '#' cell: no Filter list (nothing to filter by), This row alone still
      var trn = visTrs()[4], num = trn ? trn.cells[0] : null;
      closeMenu(); rclick(num);
      var a14 = acts(); closeMenu();
      R.chk.fmNumCell = a14.indexOf('filterMenu') < 0 && a14.indexOf('copyRow') >= 0;
      // the keyboard: the cell's menu opens on Filter, ArrowRight enters it on Filter to
      closeMenu(); rclick(cellAt('V_NAME', 6), true); await sleep(80);
      function key(k) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      var onF = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'filterMenu';
      key('ArrowRight'); await sleep(150);
      var onTo = !!document.activeElement && document.activeElement.getAttribute('data-act') === 'cellFilter';
      R.chk.fmKbd = onF && onTo;
      closeMenu();
    },
    // (2026-10-27, copymenu) the grouped view: a cell's Copy list as the flat table's; This row reads the group table's own
    // heading row
    ggcopym: async function () {
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      var tabs = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer table'), function (t) { return !!t.querySelector('thead th[data-colname="V_NAME"]') && !!t.querySelector('tbody tr td[data-column]'); });
      var tb = tabs[0] || null, th = tb ? tb.querySelector('thead th[data-colname="V_NAME"]') : null, cid = th ? th.getAttribute('data-column') : null;
      var tr = tb ? Array.prototype.filter.call(tb.querySelectorAll('tbody tr'), function (x) { return !x.classList.contains('search-hidden') && !!x.querySelector('td[data-column="' + cid + '"]'); })[0] : null;
      var td = tr ? tr.querySelector('td[data-column="' + cid + '"]') : null;
      closeMenu(); rclick(td);
      var a = acts(); sub('copyMenu'); await sleep(100);
      var l = subActs(); closeMenu();
      R.info.grouped = { tables: tabs.length, acts: a, list: l };
      R.chk.gcList = !!td && a.indexOf('copyMenu') >= 0 && l.join() === 'cellCopy,copyName,copyRow,copyColumn,copy';   // (2026-10-27, fltmenu; 2026-12-16, headsel: This entire column)
      var want = tr ? rowWant(tr, th.parentNode.children) : [];
      await choose(td, 'copyRow');
      R.info.gRow = { got: lastClip(), want: want.join('\n') };
      R.chk.gcRow = want.length >= 5 && lastClip() === want.join('\n');
    },
    // (2026-10-30, selflt) a right-click inside a selection of several cells acts on the selection: Filter to / Exclude the
    // selected values (a column's values alternatives, every column's held, the box's other conditions kept), Copy > The
    // selected cells (Ctrl+C's text and table, after the press on the item cleared the selection); outside it, the cell's
    // own; past 100 values greyed. Alt+click adds a cell's value (click-to-filter off and on: never the box replaced); a
    // link and '#' keep their click. A selection of text alone: Filter to selection in the readout (numbers: none).
    msel: async function () {
      // cell selection, as index.php loads it (this harness writes it for gg* / mauto* alone)
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
        var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
      }
      if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
      var CS = window.Penumbra.cellSel;
      // (2026-11-24, cselmenu) a right-click inside a selection opens the selection's own menu: its Filter to / Exclude the
      // selected values and Copy the selected cells are its own items (the column's menu, its last item, keeps them in its lists)
      delete SUBS.selFilter; delete SUBS.selExclude; delete SUBS.selCopy;
      async function colMenuOf(el) { closeMenu(); rclick(el); var o = item('selOther'); if (!o) return false; o.click(); await sleep(60); return !!menu() && !menu().classList.contains('pnb-hm-sel'); }
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function noteOf(el) { var x = el && el.querySelector('.pnb-hm-note'); return x ? x.textContent : ''; }
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function trOf(num) { return visTrs().filter(function (tr) { return tr.cells[0].textContent.trim() === String(num); })[0] || null; }
      function cellIn(tr, name) { var t = fth(name); return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function fx(tr) { return window.__rowsFixture[parseInt(tr.cells[0].textContent, 10) - 1]; }
      function low(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
      async function boxTo(q) { var s = document.getElementById('tableSearch'); s.value = q; if (typeof window.runTableSearch === 'function') window.runTableSearch(); else $(s).trigger('input'); await sleep(900); }
      function pick(list) { return CS.select(list.map(function (td) { return { a: td, b: td }; })); }
      function press(el) { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })); }
      async function runItem(el, act) { closeMenu(); rclick(el); var it = reach(act); if (!it || it.getAttribute('aria-disabled') === 'true') { closeMenu(); return false; } press(it); it.click(); await sleep(900); return true; }
      // an unrelated condition first (it must stay); then two names of rows sharing a status, and the first row's status
      await boxTo('V_AMOUNT > 0');
      var trs = visTrs(), ti = trs[1], tj = null;
      for (var k = 2; k < trs.length && !tj; k++) { if (low(fx(trs[k]).V_STATUS) === low(fx(ti).V_STATUS) && low(fx(trs[k]).V_NAME) !== low(fx(ti).V_NAME)) tj = trs[k]; }
      if (!ti || !tj) throw new Error('fixture: no two names of one status');
      var ni = ti.cells[0].textContent.trim(), nj = tj.cells[0].textContent.trim();
      var a = cellIn(ti, 'V_NAME'), b = cellIn(tj, 'V_NAME'), c = cellIn(ti, 'V_STATUS');
      var va = A().cellValue(a, 'V_NAME'), vb = A().cellValue(b, 'V_NAME'), vc = A().cellValue(c, 'V_STATUS');
      var n0 = pick([a, b, c]), cl = CS.cells ? CS.cells() : [];
      R.chk.selCells = n0 === 3 && cl.length === 3 && [a, b, c].every(function (td) { return cl.indexOf(td) >= 0; });
      // the right-click inside it: the Filter list is the selection's (no Filter to "value", Exclude, At least...)
      closeMenu(); rclick(b);
      var a0 = acts(), fi = item('selFilter');
      var aSel = a0.slice(), fiLab = lab(fi), exLab = lab(item('selExclude'));
      var colOk = await colMenuOf(b); var aCol = acts(); sub('filterMenu'); await sleep(100);
      var l0 = subActs();
      closeMenu(); rclick(b); fi = item('selFilter');
      R.info.menu = { acts: aSel, col: aCol.slice(0, 3), list: l0, note: noteOf(fi), title: fi ? fi.getAttribute('title') : null, va: va, vb: vb, vc: vc };
      // (cselmenu) the selection's menu: Copy the selected cells, Filter to / Exclude the selected values, ... the column's menu
      // last; that menu's Filter list is the selection's still (no Filter to "value", Exclude, At least...)
      R.chk.selMenu = aSel.indexOf('selFilter') > aSel.indexOf('selCopy') && aSel.indexOf('selExclude') === aSel.indexOf('selFilter') + 1 && aSel[aSel.length - 1] === 'selOther'
        && fiLab === 'Filter to the selected values' && exLab === 'Exclude the selected values'
        && colOk && aCol[0] === 'filterMenu' && aCol[1] === 'copyMenu' && l0.join() === 'selFilter,selExclude,filter,clickFilter';
      // (the first item takes the focus as the list opens: jQuery UI's tooltip then holds its title, in the tip it points to)
      function tipOf(el) { if (!el) return ''; var t = el.getAttribute('title'); if (t) return t; var d = el.getAttribute('aria-describedby'), n = d ? document.getElementById(d) : null; return n ? n.textContent : ''; }
      var t0 = tipOf(fi);
      R.chk.selNote = noteOf(fi) === '3 values, 2 columns' && t0.indexOf(va) >= 0 && t0.indexOf(vb) >= 0 && t0.indexOf(vc) >= 0;
      closeMenu(); rclick(b); var sci = item('selCopy'), sciL = lab(sci), sciN = noteOf(sci);
      await colMenuOf(b); sub('copyMenu'); await sleep(100);
      var l1 = subActs(), ci = item('selCopy');
      R.info.copy = { list: l1, note: noteOf(ci), sel: [sciL, sciN] };
      R.chk.selCopyList = l1[0] === 'selCopy' && l1.indexOf('cellCopy') < 0 && l1.indexOf('copyRow') > 0 && lab(ci) === 'The selected cells' && noteOf(ci) === '3 cells'
        && sciL === 'Copy the selected cells' && sciN === 'Ctrl+C';
      closeMenu();
      // Copy > The selected cells: the press on the item clears the selection, the copy is Ctrl+C's (its copy event: text and table)
      var exp = CS.payload(), realExec = document.execCommand, got = null;
      document.execCommand = function (cmd) {
        if (cmd !== 'copy') return realExec.apply(document, arguments);
        var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
        document.dispatchEvent(ev);
        got = { text: dt.getData('text/plain'), html: dt.getData('text/html'), prevented: ev.defaultPrevented, count: CS.count() };
        return true;
      };
      await runItem(b, 'selCopy');
      R.info.copied = { got: got, exp: exp ? { text: exp.text.slice(0, 300) } : null, toasts: window.__toasts.slice(-2) };
      R.chk.selCopyRuns = !!got && !!exp && got.text === exp.text && got.html === exp.html && got.prevented && got.count === 3 && got.text.indexOf(va) >= 0 && got.text.indexOf(vc) >= 0;
      // ...where the copy event is refused: the text alone, through the clipboard
      document.execCommand = function (cmd) { return cmd === 'copy' ? false : realExec.apply(document, arguments); };
      a = cellIn(trOf(ni), 'V_NAME'); c = cellIn(trOf(ni), 'V_STATUS');
      pick([a, c]); var exp2 = CS.payload();
      // (2026-12-06) ...this time from the column's menu: its Copy list kept the item when the selection got a menu of its own (cselmenu), which the run above is in
      var lci = null; if (await colMenuOf(a)) { sub('copyMenu'); await sleep(100); lci = item('selCopy'); }
      if (lci) { press(lci); lci.click(); await sleep(900); }
      document.execCommand = realExec;
      R.chk.selCopyFallback = !!exp2 && !!lci && lastClip() === exp2.text;
      // outside the selection: the cell's own list
      pick([a, c]);
      var d = cellIn(visTrs()[6], 'V_NAME');
      closeMenu(); rclick(d); sub('filterMenu'); await sleep(100);
      var l3 = subActs(); closeMenu();
      R.info.outside = l3;
      R.chk.selOutside = l3[0] === 'cellFilter' && l3.indexOf('selFilter') < 0;
      // two cells of one value: still the selection's, one value
      var sj = cellIn(trOf(nj), 'V_STATUS');
      pick([c, sj]);
      closeMenu(); rclick(c); await sleep(50);
      R.chk.selOne = !!item('selFilter') && noteOf(item('selFilter')) === '1 value';
      closeMenu();
      // past 100 values: greyed, the reason its title
      var rows40 = visTrs().slice(0, 40), blk = CS.select([{ a: cellIn(rows40[0], 'V_ID'), b: cellIn(rows40[rows40.length - 1], 'V_STATUS') }]);
      var A0 = A(), realCV = A0.cellValue, reads = 0;
      A0.cellValue = function () { reads++; return realCV.apply(this, arguments); };
      closeMenu(); rclick(cellIn(rows40[3], 'V_NAME')); sub('filterMenu'); await sleep(100);
      A0.cellValue = realCV;
      var cap = item('selFilter');
      R.info.cap = { cells: blk, note: noteOf(cap), dis: cap ? cap.getAttribute('aria-disabled') : null, title: tipOf(cap), reads: reads };
      R.chk.selCap = blk > 150 && !!cap && cap.getAttribute('aria-disabled') === 'true' && /More than 100 different values/.test(tipOf(cap)) && noteOf(cap) === 'over 100 values';
      R.chk.capStops = reads > 100 && reads < 200;   // (the reading stops past 100 values: 240 cells, about 200 of them different)
      closeMenu();
      // read once per selection: the cell's items built again (Quick actions builds them per keystroke) read only the cell's own
      a = cellIn(trOf(ni), 'V_NAME'); b = cellIn(trOf(nj), 'V_NAME'); c = cellIn(trOf(ni), 'V_STATUS');
      pick([a, b, c]);
      var thb = fth('V_NAME'), cb = { td: b, th: thb, nested: false, target: b };
      reads = 0; A0.cellValue = function () { reads++; return realCV.apply(this, arguments); };
      window.Penumbra.colMenu.items(thb, cb); var rd1 = reads;
      var it2 = window.Penumbra.colMenu.items(thb, cb), rd2 = reads - rd1;
      A0.cellValue = realCV;
      var fm2 = it2.filter(function (x) { return x.act === 'filterMenu'; })[0], fl2 = (fm2 && typeof fm2.items === 'function') ? fm2.items() : [];
      R.info.memo = [rd1, rd2, fl2.map(function (x) { return x && x.act; })];
      R.chk.selMemo = rd1 >= 1 && rd1 <= 4 && rd2 === 1 && fl2.some(function (x) { return x && x.act === 'selFilter'; });
      // Filter to the selected values: a name of either row and the status, the typed condition kept
      a = cellIn(trOf(ni), 'V_NAME'); b = cellIn(trOf(nj), 'V_NAME'); c = cellIn(trOf(ni), 'V_STATUS');
      pick([a, b, c]);
      await runItem(b, 'selFilter');
      var q1 = searchVal(), v1 = visTrs(), names1 = {};
      v1.forEach(function (tr) { names1[low(fx(tr).V_NAME)] = 1; });
      R.info.filter = { q: q1, n: v1.length, names: Object.keys(names1).slice(0, 5) };
      R.chk.selFilterRuns = v1.length > 0 && v1.every(function (tr) { var r = fx(tr); return (low(r.V_NAME) === low(va) || low(r.V_NAME) === low(vb)) && low(r.V_STATUS) === low(vc); })
        && !!names1[low(va)] && !!names1[low(vb)] && /V_NAME = \/\^\(\?:/.test(q1) && /V_STATUS = \/\^\(\?:/.test(q1);
      R.chk.selKeepsBox = q1.indexOf('V_AMOUNT > 0') >= 0 && q1.split(' and ').length === 3;
      // Exclude the selected values: every row holding any of them leaves
      await boxTo('');
      a = cellIn(trOf(ni), 'V_NAME'); c = cellIn(trOf(ni), 'V_STATUS');
      pick([a, c]);
      await runItem(a, 'selExclude');
      var q2 = searchVal(), v2 = visTrs();
      R.info.exclude = { q: q2, n: v2.length };
      R.chk.selExcludeRuns = v2.length > 0 && v2.every(function (tr) { var r = fx(tr); return low(r.V_NAME) !== low(va) && low(r.V_STATUS) !== low(vc); }) && /V_NAME != /.test(q2) && /V_STATUS != /.test(q2);
      // the readout: a selection of text alone offers Filter to selection after Count; one with numbers does not
      await boxTo('');
      a = cellIn(trOf(ni), 'V_NAME'); b = cellIn(trOf(nj), 'V_NAME');
      pick([a, b]); await sleep(150);
      var ro = document.getElementById('pnbCellSelReadout'), fb = ro ? ro.querySelector('.pnb-csel-fltbtn') : null;
      R.info.readout = ro ? ro.innerHTML.slice(0, 500) : null;
      R.chk.roButton = !!fb && fb.textContent === 'Filter to selection' && !ro.querySelector('.pnb-csel-sum') && (fb.getAttribute('title') || '').indexOf(va) >= 0;
      pick([a, cellIn(trOf(ni), 'V_AMOUNT')]); await sleep(150);
      ro = document.getElementById('pnbCellSelReadout');
      R.chk.roNoNumbers = !!ro && !ro.hidden && !!ro.querySelector('.pnb-csel-sum') && !ro.querySelector('.pnb-csel-fltbtn');
      pick([a, b]); await sleep(150);
      fb = document.querySelector('#pnbCellSelReadout .pnb-csel-fltbtn');
      if (fb) { press(fb); fb.click(); }
      await sleep(900);
      var v4 = visTrs();
      R.info.roRun = { q: searchVal(), n: v4.length };
      R.chk.roRuns = !!fb && v4.length > 0 && v4.every(function (tr) { var n = low(fx(tr).V_NAME); return n === low(va) || n === low(vb); }) && /V_NAME = \/\^\(\?:/.test(searchVal());
      // a Mac's Ctrl+click is its right-click: the selection stays for the menu (Cmd adds a cell there); elsewhere Ctrl adds
      function ctrlPress(td) { td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, ctrlKey: true })); window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 })); }
      // (2026-11-17) the box cleared first: the readout's filter above is still on, and a build that filters to ONE of the two
      // names (mutant sl-onevalue) hid row nj, so dd was null and the scenario died here (F-msel) with its checks unread
      await boxTo('');
      a = cellIn(trOf(ni), 'V_NAME'); c = cellIn(trOf(ni), 'V_STATUS'); var dd = cellIn(trOf(nj), 'V_NAME');
      pick([a, c]);
      Object.defineProperty(navigator, 'platform', { configurable: true, get: function () { return 'MacIntel'; } });
      ctrlPress(dd); await sleep(50);
      var onMac = CS.count();
      delete navigator.platform;
      ctrlPress(dd); await sleep(50);
      var onWin = CS.count();
      R.info.macCtrl = [onMac, onWin, navigator.platform];
      R.chk.macCtrl = onMac === 2 && onWin === 3;
      // Alt+click adds a cell's value: click-to-filter off, then on (its plain click would replace the box); a link and '#' keep theirs
      await boxTo('');
      var reached = 0;
      function seen(e) { reached++; if (e.target.closest && e.target.closest('a[href]')) e.preventDefault(); }
      document.addEventListener('click', seen);
      function altClick(el) { return !el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true, button: 0 })); }
      document.body.classList.remove('pnb-click-filter');
      var p5 = altClick(cellIn(trOf(ni), 'V_NAME')); await sleep(900);
      var q5 = searchVal();
      document.body.classList.add('pnb-click-filter');
      var r0 = reached;
      altClick(cellIn(trOf(ni), 'V_STATUS')); await sleep(900);
      var q6 = searchVal(), r6 = reached - r0;
      R.info.alt = { q5: q5, q6: q6, prevented: p5, reached: r6 };
      R.chk.altAdds = p5 && /^V_NAME = \/\^\(\?:/.test(q5) && q6.indexOf('V_NAME = ') >= 0 && q6.indexOf('V_STATUS = ') >= 0 && q6.indexOf('//') < 0 && r6 === 0;
      // a double-click's second click adds nothing (and the click-to-filter on still never takes it)
      var dEv = new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true, button: 0, detail: 2 }), rd0 = reached;
      cellIn(trOf(ni), 'V_AMOUNT').dispatchEvent(dEv); await sleep(900);
      R.info.altDouble = { q: searchVal(), prevented: dEv.defaultPrevented, reached: reached - rd0 };
      R.chk.altDouble = searchVal() === q6 && dEv.defaultPrevented && reached === rd0;
      var lnk = document.querySelector('#resultsTable tbody tr:not(.search-hidden) td a[href]'), num = document.querySelector('#resultsTable tbody tr:not(.search-hidden) td[data-column="#"]');
      var before = searchVal(), r1 = reached;
      if (lnk) altClick(lnk);
      if (num) altClick(num);
      await sleep(600);
      R.info.altKeep = { link: !!lnk, num: !!num, reached: reached - r1, q: searchVal() };
      R.chk.altLinkNum = !!lnk && !!num && reached - r1 === 2 && searchVal() === before;
      // a plain click with click-to-filter on still puts its value in place of the box (the report's own, untouched)
      var pc = cellIn(visTrs()[0], 'V_STATUS'), pv = pc ? A().cellValue(pc, 'V_STATUS') : '';
      if (pc) pc.click();
      await sleep(900);
      R.chk.plainClickReplaces = !!pc && searchVal() === 'V_STATUS = //' + pv + '//';
      document.removeEventListener('click', seen);
      document.body.classList.remove('pnb-click-filter');
      await boxTo('');
    },
    // (2026-10-30, selflt) the grouped view: a selection in a group's table - the selection's Filter list, and its filter
    ggsel: async function () {
      var CS = window.Penumbra.cellSel;   // (gg*: the harness loads cell selection)
      var tabs = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer table'), function (t) { return !!t.querySelector('thead th[data-colname="V_NAME"]') && !!t.querySelector('tbody tr td[data-column]'); });
      var tb = tabs[0] || null, th = tb ? tb.querySelector('thead th[data-colname="V_NAME"]') : null, ths = tb ? tb.querySelector('thead th[data-colname="V_STATUS"]') : null;
      var tr = tb ? Array.prototype.filter.call(tb.querySelectorAll('tbody tr'), function (x) { return !x.classList.contains('search-hidden') && x.style.display !== 'none' && !!x.querySelector('td[data-column]'); })[0] : null;
      var a = tr ? tr.querySelector('td[data-column="' + th.getAttribute('data-column') + '"]') : null, c = tr ? tr.querySelector('td[data-column="' + ths.getAttribute('data-column') + '"]') : null;
      var n = (a && c && CS) ? CS.select([{ a: a, b: a }, { a: c, b: c }]) : 0;
      closeMenu(); rclick(a); await sleep(100);
      var l = acts().filter(function (x) { return /^sel(Filter|Exclude)$/.test(x); }), it = item('selFilter');   // (cselmenu) the selection's menu
      if (it) it.click();
      await sleep(1200);
      var q = searchVal();
      R.info.g = { n: n, list: l, q: q };
      R.chk.gsMenu = n === 2 && l[0] === 'selFilter' && l[1] === 'selExclude';
      R.chk.gsFilter = /V_NAME = \/\^\(\?:/.test(q) && /V_STATUS = \/\^\(\?:/.test(q);
    },
    // (2026-11-24, cselmenu) the selection's own menu: every figure (a click copies it, the selection stays), Copy all figures,
    // Show in the status bar (a tick in place, the menu stays), Select this column / row, Clear, the column's menu last, and
    // the readout's right-click
    // (2026-12-05, delhide) Delete - or Backspace - with a whole column selected offers to hide it: js/penumbra_cellsel.js
    // hands the key to js/penumbra_colmenu.js offerHide, end to end with the real modules. The menu "Hide NAME?" at the cell
    // (Hide this column, Enter, focused; Cancel, Esc; nothing else); Esc keeps the column, the selection and the focus;
    // Enter hides it with the notice's Undo and the focus on the cell taking its place; the last column shown gets a notice;
    // no offer for a viewer who may not arrange the columns, in a snapshot comparison, outside the table and its groups, for
    // '#', a hidden, an unknown column or a cell no longer in the page; the editor's marker while View Options keep Column
    // Organization from viewers; a grouped view, drawn again, finds the row by its group and row index
    mdelhide: async function () {
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
        var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
      }
      if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
      var CS = window.Penumbra.cellSel, CM = window.Penumbra.colMenu, RT = document.getElementById('resultsTable');
      function kd(k, o) { var ev = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); (document.activeElement || document.body).dispatchEvent(ev); return ev; }
      function noteOf(el) { var x = el && el.querySelector('.pnb-hm-note'); return x ? x.textContent : ''; }
      function title() { var t = menu() && menu().querySelector('.pnb-hm-title'); return t ? t.textContent : ''; }
      function shownIds() { return A().layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return String(c.colId); }); }
      function shown(id) { return shownIds().indexOf(id) >= 0; }
      function visTrs() { return Array.prototype.filter.call(RT.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length; }); }
      function cellOfId(tr, id) { return tr ? tr.querySelector('td[data-column="' + id + '"]') : null; }
      async function colSel(td) { closeMenu(); CS.clear(); CS.activate(td); await sleep(30); kd(' ', { ctrlKey: true }); await sleep(80); return CS.count(); }
      var amt = fth('V_AMOUNT').getAttribute('data-column'), dat = fth('V_DATE').getAttribute('data-column');
      var order0 = shownIds().join(), admin0 = window.penumbra_vars.isAdmin;
      var tr = visTrs()[2], td = cellOfId(tr, amt);
      var nCol = visTrs().filter(function (x) { return !!cellOfId(x, amt); }).length;
      // Ctrl+Space, Delete: the menu
      var n1 = await colSel(td), ev1 = kd('Delete'); await sleep(80);
      var a1 = acts(), hi = item('hideSel'), ca = item('hideCancel');
      R.info.menu = { n: n1, want: nCol, acts: a1, title: title(), focus: !!hi && document.activeElement === hi, notes: [noteOf(hi), noteOf(ca)] };
      R.chk.dhMenu = nCol > 3 && n1 === nCol && a1.join() === 'hideSel,hideCancel' && title().indexOf('Hide V_AMOUNT?') >= 0 && noteOf(hi) === 'Enter' && noteOf(ca) === 'Esc' && !!hi && document.activeElement === hi;
      R.chk.dhTaken = !!menu() && ev1.defaultPrevented;
      // Esc: closed; the column, the selection and the focus as they were
      kd('Escape'); await sleep(80);
      R.info.esc = { menu: !!menu(), shown: shown(amt), n: CS.count(), focus: document.activeElement === td };
      R.chk.dhEscKeeps = n1 === nCol && !menu() && shown(amt) && CS.count() === nCol && document.activeElement === td;
      // Delete, Enter: hidden with the notice's Undo, the selection gone, the focus on the row's next column (V_DATE)
      kd('Delete'); await sleep(80);
      var m2 = !!menu();
      kd('Enter'); await sleep(400);
      var nx = cellOfId(tr, dat), ub = undoBtn(/Hid V_AMOUNT/);
      R.info.hide = { menu: m2, shown: shown(amt), toast: lastToast(), undo: !!ub, n: CS.count(), active: !!nx && CS.active() === nx, focus: !!nx && document.activeElement === nx };
      R.chk.dhEnterHides = m2 && !shown(amt) && !!ub && CS.count() === 0 && !menu();
      R.chk.dhFocusNext = m2 && !shown(amt) && !!nx && CS.active() === nx && document.activeElement === nx;
      // Undo: back in its place
      if (ub) { ub.click(); } await sleep(400);
      R.chk.dhUndo = !!ub && shown(amt) && shownIds().join() === order0;
      // the last column shown: the notice, no menu, the key taken
      var keep = {}, l1 = JSON.parse(JSON.stringify(A().layout()));
      l1.cols.forEach(function (c) { keep[String(c.colId)] = c.visible; c.visible = String(c.colId) === amt; });
      A().applyLayout(l1); await sleep(400);
      tr = visTrs()[2]; td = cellOfId(tr, amt);
      var nL = td ? await colSel(td) : 0;
      window.__toasts.length = 0;
      var evL = kd('Delete'); await sleep(80);
      R.info.last = { n: nL, shown: shownIds().length, toast: lastToast(), menu: !!menu() };
      R.chk.dhLast = shownIds().length === 1 && nL > 3 && !menu() && /The last column shown cannot be hidden/.test(lastToast()) && evL.defaultPrevented && shown(amt);
      closeMenu(); CS.clear();
      var l2 = JSON.parse(JSON.stringify(A().layout()));
      l2.cols.forEach(function (c) { if (keep.hasOwnProperty(String(c.colId))) { c.visible = keep[String(c.colId)]; } });
      A().applyLayout(l2); await sleep(400);
      tr = visTrs()[2]; td = cellOfId(tr, amt);
      R.info.restored = shownIds().join() === order0;
      // a viewer who may not arrange the columns: no offer, the key not taken
      var nR = await colSel(td);
      window.penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
      var evR = kd('Delete'); await sleep(80);
      R.info.restr = { n: nR, menu: !!menu(), prevented: evR.defaultPrevented };
      R.chk.dhRestricted = nR === nCol && !menu() && !evR.defaultPrevented && shown(amt);
      window.penumbra_vars.isAdmin = admin0; window._penumbraHideColumns = false; closeMenu();
      // a snapshot comparison: no offer
      var nC = await colSel(td);
      document.body.classList.add('snapshot-comparison-active');
      var evC = kd('Delete'); await sleep(80);
      R.info.cmp = { n: nC, menu: !!menu(), prevented: evC.defaultPrevented };
      R.chk.dhCompare = nC === nCol && !menu() && !evC.defaultPrevented;
      document.body.classList.remove('snapshot-comparison-active'); closeMenu(); CS.clear();
      // straight calls: false outside the table and its groups, for '#', a hidden or an unknown column, a cell no longer in
      // the page, no argument; the table's own opens the menu
      var fk = document.createElement('table');
      fk.innerHTML = '<tbody><tr><td data-column="' + amt + '">1</td></tr></tbody>'; document.body.appendChild(fk);
      var hid = A().layout().cols.filter(function (c) { return !c.visible; })[0];
      var g = [CM.offerHide({ T: fk, col: amt, at: fk.querySelector('td') })]; closeMenu();
      g.push(CM.offerHide({ T: RT, col: '#', at: td })); closeMenu();
      g.push(hid ? CM.offerHide({ T: RT, col: String(hid.colId), at: td }) : 'no hidden column'); closeMenu();
      g.push(CM.offerHide({ T: RT, col: 'NO_SUCH_COLUMN', at: td })); closeMenu();
      g.push(CM.offerHide({ T: RT, col: amt, at: document.createElement('td') })); closeMenu();
      g.push(CM.offerHide(null)); closeMenu();
      fk.remove();
      var pos = CM.offerHide({ T: RT, col: amt, at: td }), posMenu = !!menu() && !!item('hideSel');
      closeMenu();
      R.info.guards = { g: g, pos: !!pos, posMenu: posMenu };
      R.chk.dhGuards = g.every(function (x) { return x === false; }) && !!pos && posMenu;
      // the editor's marker while View Options keep Column Organization from viewers (its box unticked)
      var cb = document.getElementById('viewOptionColumns'), made = !cb;
      if (made) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'viewOptionColumns'; cb.style.display = 'none'; document.body.appendChild(cb); }
      var was = cb.checked;
      cb.checked = false;
      var nM = await colSel(td);
      kd('Delete'); await sleep(80);
      var hm = item('hideSel');
      R.info.marker = { made: made, n: nM, cls: hm && hm.className, aria: hm && hm.getAttribute('aria-label') };
      R.chk.dhMarker = nM === nCol && !!hm && hm.classList.contains('pnb-user-hidden') && /\(hidden from viewers\)$/.test(hm.getAttribute('aria-label') || '');
      closeMenu(); CS.clear();
      cb.checked = was; if (made) { cb.remove(); }
      // a grouped view (V_STATUS): hidden there, the view drawn again, the focus on the same row's next column in its group
      var okG = await oneClick('V_STATUS', 3);
      $('#expandAllGroups').trigger('click'); await sleep(400);   // (the groups open closed here)
      var gt = document.querySelector('#groupedResultsContainer .group-wrapper .group-content > table');
      var gtrs = gt ? Array.prototype.filter.call(gt.tBodies[0].rows, function (x) { return x.style.display !== 'none' && x.getClientRects().length && !!x.querySelector('td[data-column="' + amt + '"]'); }) : [];
      var gtr = gtrs[1] || null, gtd = cellOfId(gtr, amt), gw = gt ? gt.closest('.group-wrapper') : null;
      var gpath = gw ? (gw.getAttribute('data-group-path') || gw.getAttribute('data-group-key')) : null, gri = gtr ? gtr.getAttribute('data-row-index') : null;
      var nG = gtd ? await colSel(gtd) : 0;
      kd('Delete'); await sleep(80);
      var gm = !!menu() && title().indexOf('Hide V_AMOUNT?') >= 0;
      kd('Enter'); await sleep(900);
      var ac = CS.active(), atr = ac ? ac.closest('tr') : null, aw = ac ? ac.closest('.group-wrapper') : null;
      var apath = aw ? (aw.getAttribute('data-group-path') || aw.getAttribute('data-group-key')) : null;
      R.info.grp = { ok: okG, n: nG, menu: gm, path: gpath, ri: gri, col: ac && ac.getAttribute('data-column'), row: atr && atr.getAttribute('data-row-index'),
                     apath: apath, hidden: !shown(amt), redrawn: !!gtd && !gtd.isConnected, focus: !!ac && document.activeElement === ac };
      R.chk.dhGrouped = okG && nG > 1 && gm && !shown(amt) && gri !== null && !!ac && ac.getAttribute('data-column') === dat && !!atr
        && atr.getAttribute('data-row-index') === gri && apath === gpath && document.activeElement === ac;
      var ubG = undoBtn(/Hid V_AMOUNT/);
      if (ubG) { ubG.click(); } await sleep(500);
      CS.clear(); closeMenu();
      await flat();
    },
    // (2026-12-05, delsweep) a Mac (navigator.platform MacIntel): Ctrl+click is its right-click (the press leaves the
    // selection alone, the contextmenu that follows opens the cell menu) and the menu's Select this column leaves the focus on
    // the cell, so the delete key (Backspace) offers to hide the column; fn+delete (Delete) too; Cmd, Option or Control with
    // the delete key left alone; Cmd+Space selects the column as Ctrl+Space does, Return hides it (focus on the row's next
    // column), Undo brings it back
    mdelmac: async function () {
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
        var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
      }
      if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
      var CS = window.Penumbra.cellSel, RT = document.getElementById('resultsTable');
      function kd(k, o) { var ev = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); (document.activeElement || document.body).dispatchEvent(ev); return ev; }
      function press(el) { if (el) el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })); }
      function clickIt(el) { if (!el) return false; press(el); el.click(); return true; }
      function shownIds() { return A().layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return String(c.colId); }); }
      function shown(id) { return shownIds().indexOf(id) >= 0; }
      function visTrs() { return Array.prototype.filter.call(RT.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length; }); }
      function cellOfId(tr, id) { return tr ? tr.querySelector('td[data-column="' + id + '"]') : null; }
      var amt = fth('V_AMOUNT').getAttribute('data-column'), dat = fth('V_DATE').getAttribute('data-column');
      var order0 = shownIds().join();
      var tr = visTrs()[2], td = cellOfId(tr, amt);
      var nCol = visTrs().filter(function (x) { return !!cellOfId(x, amt); }).length;
      Object.defineProperty(navigator, 'platform', { configurable: true, get: function () { return 'MacIntel'; } });
      try {
        // Ctrl+click with nothing selected: the press adds nothing, the contextmenu (Ctrl held, as a Mac sends it) opens the
        // cell menu, Select this column selects the column with the focus on the clicked cell
        closeMenu(); CS.clear(); if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); } await sleep(30);
        var r = td.getBoundingClientRect(), x = Math.round(r.left + 6), y = Math.round(r.top + 6);
        td.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1, ctrlKey: true, clientX: x, clientY: y }));
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0, ctrlKey: true, clientX: x, clientY: y }));
        var nPress = CS.count();
        var prev = !td.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 0, ctrlKey: true, clientX: x, clientY: y }));
        await sleep(50);
        var mOpen = !!menu(), sc1 = item('selColumn');
        // (delsweep L3) ...a pointer's menu: at the pointer (a keyboard's drops from the cell's corner)
        var mrc = menu() ? menu().getBoundingClientRect() : null;
        R.info.macPtr = { menu: mOpen, inMenu: !!menu() && menu().contains(document.activeElement), at: mrc ? [Math.round(mrc.left), Math.round(mrc.top)] : null, ptr: [x, y], cell: [Math.round(r.left), Math.round(r.bottom)] };
        R.chk.macPointer = mOpen && !!mrc && Math.abs(mrc.left - x) <= 2 && Math.abs(mrc.top - y) <= 2;
        var ok1 = clickIt(sc1); await sleep(300);
        var ae = document.activeElement;
        R.info.macMenu = { press: nPress, prevented: prev, menu: mOpen, item: !!sc1, n: CS.count(), want: nCol, active: CS.active() === td,
                           focus: ae === td, ae: ae ? ae.tagName + '.' + (ae.className || '') : null };
        R.chk.macMenuSelects = nPress === 0 && prev && mOpen && ok1 && CS.count() === nCol && CS.active() === td && ae === td;
        // the delete key (Backspace): the offer, the key taken; Esc keeps it all
        var evB = kd('Backspace'); await sleep(80);
        var mB = !!menu() && !!item('hideSel');
        R.info.macBs = { menu: mB, prevented: evB.defaultPrevented };
        R.chk.macBackspaceOffers = mB && evB.defaultPrevented;
        kd('Escape'); await sleep(80);
        R.chk.macEscKeeps = !menu() && CS.count() === nCol && document.activeElement === td && shown(amt);
        // fn+delete (Delete): the offer too
        var evD = kd('Delete'); await sleep(80);
        R.chk.macFnDelete = !!menu() && !!item('hideSel') && evD.defaultPrevented;
        kd('Escape'); await sleep(80);
        // Cmd, Option, Control with the delete key: nothing
        var evs = [kd('Backspace', { metaKey: true }), kd('Backspace', { altKey: true }), kd('Backspace', { ctrlKey: true }), kd('Delete', { metaKey: true })];
        await sleep(80);
        R.info.macMods = { menu: !!menu(), prevented: evs.map(function (e) { return e.defaultPrevented; }), n: CS.count() };
        R.chk.macModsLeft = !menu() && evs.every(function (e) { return !e.defaultPrevented; }) && CS.count() === nCol && shown(amt);
        closeMenu();
        // Cmd+Space (where Spotlight leaves it to the page): the column; the delete key, Return: hidden, the focus on the
        // row's next column (V_DATE)
        CS.clear(); CS.activate(td); await sleep(30);
        kd(' ', { metaKey: true }); await sleep(80);
        var nCmd = CS.count();
        kd('Backspace'); await sleep(80);
        var mC = !!menu() && !!item('hideSel');
        kd('Enter'); await sleep(400);
        var nx = cellOfId(tr, dat), ub = undoBtn(/Hid V_AMOUNT/);
        R.info.macCmd = { n: nCmd, menu: mC, shown: shown(amt), undo: !!ub, focus: !!nx && document.activeElement === nx };
        R.chk.macCmdSpaceHides = nCmd === nCol && mC && !shown(amt) && !!ub && !!nx && CS.active() === nx && document.activeElement === nx;
        if (ub) { ub.click(); } await sleep(400);
        R.chk.macUndo = !!ub && shown(amt) && shownIds().join() === order0;
        // (delsweep L2) the selection's menu shows a Mac's keys: Cmd+C (its Ctrl+C copies nothing) and Cmd+A; Select this column
        // keeps Control, as its symbol ((2026-12-06, mackeys) Cmd+Space is Spotlight's)
        tr = visTrs()[2]; td = cellOfId(tr, amt);
        CS.clear(); CS.activate(td); await sleep(30); kd(' ', { ctrlKey: true }); await sleep(80);
        closeMenu(); rclick(td); await sleep(80);
        function noteOf(el) { var q = el && el.querySelector('.pnb-hm-note'); return q ? q.textContent : ''; }
        // (2026-12-16, headsel) a whole column: Cmd+C is Copy this column's; a block of cells: Copy the selected cells'
        var cmd = String.fromCharCode(0x2318), cpc = item('selCopyCols'), tbl = item('selTable'), scl = item('selColumn');
        var okCol = !!cpc && noteOf(cpc) === cmd + 'C' && noteOf(tbl) === cmd + 'A' && noteOf(scl) === String.fromCharCode(0x2303) + 'Space';
        closeMenu(); CS.select([{ a: td, b: cellOfId(tr, dat) }]); await sleep(60); rclick(td); await sleep(80);
        var cpy = item('selCopy');
        R.info.macNotes = { sel: !!(menu() && menu().classList.contains('pnb-hm-sel')), col: okCol, copy: noteOf(cpy), title: cpy ? cpy.getAttribute('title') : null };
        R.chk.macNotes = okCol && !!cpy && noteOf(cpy) === cmd + 'C' && /^As Cmd\+C copies/.test(cpy.getAttribute('title') || '');
        closeMenu();
      } finally {
        delete navigator.platform;
        closeMenu(); CS.clear();
      }
    },
    // (2026-12-05, delsweep) Delete-to-hide's close-out sweep: Cancel clicked keeps the column, the selection and the focus,
    // and the offer closes with its selection (D2); a scroll or the window's blur closing it gives the focus back (D3); no stale
    // "browser's menu" footer from a right-click over a link (F2); a held Delete on the last column shown says so once (F3); a
    // column moved under the selection (as Quick actions move one, no press) takes the selection away at the next key (D4); in
    // the List layout the row stays where it was on screen (G1)
    mdelsweep: async function () {
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk0 = document.createElement('link'); lk0.rel = 'stylesheet'; lk0.href = 'penumbra_cellsel.css'; document.head.appendChild(lk0);
        var sc0 = document.createElement('script'); sc0.src = 'penumbra_cellsel.js'; document.body.appendChild(sc0);
      }
      if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
      var CS = window.Penumbra.cellSel, RT = document.getElementById('resultsTable');
      function kd(k, o) { var ev = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})); (document.activeElement || document.body).dispatchEvent(ev); return ev; }
      function press(el) { if (el) el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })); }
      function shownIds() { return A().layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return String(c.colId); }); }
      function shown(id) { return shownIds().indexOf(id) >= 0; }
      function visTrs() { return Array.prototype.filter.call(RT.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length; }); }
      function cellOfId(tr, id) { return tr ? tr.querySelector('td[data-column="' + id + '"]') : null; }
      async function colSel(td) { closeMenu(); CS.clear(); CS.activate(td); await sleep(30); kd(' ', { ctrlKey: true }); await sleep(80); return CS.count(); }
      var amt = fth('V_AMOUNT').getAttribute('data-column'), dat = fth('V_DATE').getAttribute('data-column');
      var lay0 = JSON.parse(JSON.stringify(A().layout())), order0 = shownIds().join();
      var warns = [], cw0 = console.warn; console.warn = function () { warns.push(Array.prototype.map.call(arguments, function (a) { return String(a && a.stack || a); }).join(' ').slice(0, 400)); return cw0.apply(console, arguments); };
      var tr = visTrs()[2], td = cellOfId(tr, amt);
      var nCol = visTrs().filter(function (x) { return !!cellOfId(x, amt); }).length;
      // D2: Cancel clicked (its press, then the click): the menu goes; the column, the selection and the focus stay
      var n1 = await colSel(td); kd('Delete'); await sleep(80);
      var ca = item('hideCancel'), m1 = !!menu(), cls1 = menu() ? menu().className : '';
      if (ca) { press(ca); ca.click(); } await sleep(150);
      R.info.cancel = { n: n1, want: nCol, menu: m1, cls: cls1, after: { menu: !!menu(), n: CS.count(), focus: document.activeElement === td, ae: document.activeElement ? document.activeElement.tagName : null, shown: shown(amt) } };
      R.chk.dsCancelClick = n1 === nCol && m1 && !!ca && !menu() && CS.count() === nCol && document.activeElement === td && shown(amt);
      // ...and the offer closes with its selection (cleared under it, as a redraw clears it)
      if (CS.count() !== nCol) { await colSel(td); }
      kd('Delete'); await sleep(80);
      var m2 = !!menu(); CS.clear(); await sleep(60);
      R.info.closesWithSel = { menu: m2, after: !!menu() };
      R.chk.dsClosesWithSel = m2 && !menu();
      closeMenu();
      // D3: a scroll, the window's blur: the offer closes, the focus back on the cell, the selection kept
      var n3 = await colSel(td); kd('Delete'); await sleep(80);
      var m3 = !!menu();
      document.dispatchEvent(new Event('scroll')); await sleep(80);
      R.info.scroll = { n: n3, menu: m3, after: !!menu(), focus: document.activeElement === td, ae: document.activeElement ? document.activeElement.tagName : null, count: CS.count() };
      R.chk.dsScrollRefocus = n3 === nCol && m3 && !menu() && document.activeElement === td && CS.count() === nCol;
      if (CS.count() !== nCol || document.activeElement !== td) { await colSel(td); }
      kd('Delete'); await sleep(80);
      var m4 = !!menu();
      window.dispatchEvent(new Event('blur')); await sleep(80);
      R.info.blur = { menu: m4, after: !!menu(), focus: document.activeElement === td, count: CS.count() };
      R.chk.dsBlurRefocus = m4 && !menu() && document.activeElement === td && CS.count() === nCol;
      closeMenu(); CS.clear();
      // F2: the footer of the selection's menu opened over a link in a selected cell (Shift+right-click for the browser's menu
      // there) does not follow onto Delete's offer. (A plain link in a cell gives the browser's own menu: no footer to keep.)
      var n5 = await colSel(td), td2 = cellOfId(visTrs()[3], amt), ln = document.createElement('a');
      ln.href = '#zzdelsweep'; ln.textContent = 'zz'; td2.appendChild(ln);
      rclick(ln); await sleep(60);
      var footLink = !!(menu() && menu().querySelector('.pnb-hm-foot')), linkTitle = menu() ? menu().getAttribute('aria-label') : null;
      closeMenu(); ln.remove(); await sleep(30);
      try { td.focus({ preventScroll: true }); } catch (eF) { }
      var n5b = CS.count();
      kd('Delete'); await sleep(80);
      var footOffer = !!(menu() && menu().querySelector('.pnb-hm-foot'));
      R.info.foot = { n: n5, link: footLink, linkTitle: linkTitle, kept: n5b, offer: footOffer, menu: !!menu(), title: menu() ? menu().getAttribute('aria-label') : null };
      R.chk.dsFootReset = n5 === nCol && footLink && n5b === nCol && !!item('hideSel') && !footOffer;
      closeMenu(); CS.clear();
      // F3: a held Delete on the last column shown: one notice, however long the key repeats
      var keep = {}, l1 = JSON.parse(JSON.stringify(A().layout()));
      l1.cols.forEach(function (c) { keep[String(c.colId)] = c.visible; c.visible = String(c.colId) === amt; });
      A().applyLayout(l1); await sleep(400);
      tr = visTrs()[2]; td = cellOfId(tr, amt);
      var nL = td ? await colSel(td) : 0;
      window.__toasts.length = 0;
      var evF = kd('Delete'); await sleep(40);
      var t1 = window.__toasts.length;
      kd('Delete', { repeat: true }); kd('Delete', { repeat: true }); kd('Backspace', { repeat: true }); await sleep(80);
      R.info.repeat = { n: nL, first: t1, taken: evF.defaultPrevented, after: window.__toasts.length, toasts: window.__toasts.slice(0, 4) };
      R.chk.dsRepeatOnce = nL > 3 && t1 === 1 && evF.defaultPrevented && window.__toasts.length === 1;
      closeMenu(); CS.clear();
      A().applyLayout(JSON.parse(JSON.stringify(lay0))); await sleep(400);
      tr = visTrs()[2]; td = cellOfId(tr, amt);
      // D4: a column moved IN PLACE under the selection, as main.js's cell plan moves cells (inside each row, which the
      // selection's watcher does not see; a layout applied here also redraws the summary rows, which ends the selection by
      // itself): the next key takes the selection away, its cells named by their old places
      // (2026-12-17, hssweep) ...a key pressed at once, that is: a moment later it goes by itself (cellsel's fgMoved)
      var nM = await colSel(td), paint0 = RT.querySelectorAll('td.pnb-csel').length;
      var hrow = document.getElementById('tableHeader');
      var tha = hrow ? hrow.querySelector('th[data-column="' + amt + '"]') : null, thd = hrow ? hrow.querySelector('th[data-column="' + dat + '"]') : null;
      var pairs = Array.prototype.map.call(RT.tBodies[0].rows, function (x) { return [cellOfId(x, amt), cellOfId(x, dat)]; }).filter(function (p) { return p[0] && p[1]; });
      if (tha && thd) { hrow.insertBefore(thd, tha); pairs.forEach(function (p) { p[0].parentNode.insertBefore(p[1], p[0]); }); }
      var kept = document.activeElement === td && td.isConnected, paint1 = RT.querySelectorAll('td.pnb-csel').length, n1m = CS.count();
      kd('Shift', { shiftKey: true });
      var paint2 = RT.querySelectorAll('td.pnb-csel').length, n2m = CS.count(); await sleep(80);
      if (tha && thd) { hrow.insertBefore(tha, thd); pairs.forEach(function (p) { p[1].parentNode.insertBefore(p[0], p[1]); }); }
      await sleep(100);
      R.info.move = { n: nM, th: !!(tha && thd), pairs: pairs.length, kept: kept, paint0: paint0, paint1: paint1, n1: n1m, paint2: paint2, n2: n2m, back: shownIds().join() === order0 };
      R.chk.dsMoveClears = nM === nCol && !!(tha && thd) && kept && paint1 >= nCol && n1m === nCol && paint2 === 0 && n2m === 0;
      CS.clear(); closeMenu();
      // G1: the List layout (a box per group, scrolled to its middle): Delete, Enter - the row stays where it was on screen
      // (the List layout's add-on is in the page for mperf / mrerun / gg* / mauto* only: brought in here, as the cell selection is)
      if (!(window.Penumbra && window.Penumbra.groupList)) {
        var lk1 = document.createElement('link'); lk1.rel = 'stylesheet'; lk1.href = 'penumbra_grouplist.css'; document.head.appendChild(lk1);
        var sc1 = document.createElement('script'); sc1.src = 'penumbra_grouplist.js'; document.body.appendChild(sc1);
        await until(function () { return !!(window.Penumbra && window.Penumbra.groupList); }, 8000);
      }
      var okG = await oneClick('V_STATUS', 3);
      $('#expandAllGroups').trigger('click'); await sleep(400);   // (the groups open closed here)
      closeMenu(); rclick(bandEl('Open')); await sleep(60); var bandActs = menu() ? acts() : null; closeMenu();
      var swG = !!bandEl('Open') && await choose(bandEl('Open'), 'gList');
      await sleep(500);
      var G = window.Penumbra.groupList, best = null;
      function pathOfW(w) { return w.getAttribute('data-group-path') || w.getAttribute('data-group-key'); }
      Array.prototype.forEach.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), function (w) {
        var n = w.querySelectorAll(':scope > .group-content > table > tbody > tr[data-row-index]').length;
        if (!best || n > best.n) { best = { n: n, p: pathOfW(w) }; }
      });
      if (best && G && G.select) { G.select(best.p); } await sleep(500);
      var bw = best ? (Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), function (w) { return pathOfW(w) === best.p; })[0] || null) : null;
      var box = bw ? bw.querySelector(':scope > .group-content') : null, over = !!box && box.scrollHeight > box.clientHeight + 60;
      if (over) { box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) / 2); } await sleep(150);
      var br = box ? box.getBoundingClientRect() : null, gtd = null;
      if (box) {
        Array.prototype.forEach.call(box.querySelectorAll(':scope > table > tbody > tr[data-row-index]'), function (x) {
          var c = cellOfId(x, amt); if (!c || gtd) { return; } var r = c.getBoundingClientRect();
          if (r.top > br.top + br.height * 0.4 && r.bottom < br.bottom - 4) { gtd = c; }
        });
      }
      var gri = gtd ? gtd.closest('tr').getAttribute('data-row-index') : null;
      var nG = gtd ? await colSel(gtd) : 0, y0 = gtd ? gtd.getBoundingClientRect().top : null, top0 = box ? box.scrollTop : null;
      if (gtd) { kd('Delete'); await sleep(80); kd('Enter'); await sleep(900); }
      var ac = CS.active(), y1 = ac ? ac.getBoundingClientRect().top : null, box1 = ac ? ac.closest('.group-content') : null, atr = ac ? ac.closest('tr') : null;
      R.info.list = { iw: window.innerWidth, bandActs: bandActs, warns: warns.slice(0, 3), ok: okG, sw: swG, on: glOn(), layout: L(), rows: best && best.n, over: over, n: nG, ri: gri, y0: y0 === null ? null : Math.round(y0), y1: y1 === null ? null : Math.round(y1),
                      top0: top0, top1: box1 ? box1.scrollTop : null, col: ac && ac.getAttribute('data-column'), row: atr && atr.getAttribute('data-row-index'), hidden: !shown(amt), focus: !!ac && document.activeElement === ac };
      R.chk.dsRowStays = okG && glOn() && over && nG > 1 && !shown(amt) && !!ac && ac.getAttribute('data-column') === dat && !!atr && atr.getAttribute('data-row-index') === gri
        && document.activeElement === ac && Math.abs(y1 - y0) <= 2;
      var ubL = undoBtn(/Hid V_AMOUNT/); if (ubL) { ubL.click(); } await sleep(500);
      CS.clear(); closeMenu();
      if (glOn() && bandEl('Open')) { await choose(bandEl('Open'), 'gStacked'); }
      await flat();
    },
    // (2026-12-06, glkeep) A column change draws the grouped view again, every box at its top and left edge: the List layout's
    // reader lost their place. The row they are on stays where it was on screen: each change from a heading's menu and its Undo,
    // a cell's, Column Organization's Apply, a box scrolled sideways, and a Stacked group's own box (from its heading).
    ggkeep: async function () {
      var K = gkKit();
      function spItem(n) { return Array.prototype.filter.call(document.querySelectorAll('#spColumnList .sp-col-item'), function (el) { return el.getAttribute('data-colname') === n; })[0] || null; }
      // `from` dropped just above `to` in Column Organization's list
      function spDrag(from, to) {
        var s = spItem(from), t = spItem(to);
        if (!s || !t) { return false; }
        var dt = new DataTransfer(), r = t.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: Math.round(r.left + 10), clientY: Math.round(r.top + 1) };
        s.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
        t.dispatchEvent(new DragEvent('dragover', o));
        t.dispatchEvent(new DragEvent('drop', o));
        s.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
        return true;
      }
      await K.list();
      // a heading's menu: Hide and its Undo, Move, Show here, Show all
      await K.keeps('gkHide', async function () { return (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME'); });
      await K.keeps('gkUndo', async function () { var b = undoBtn(/Hid V_NAME/); if (b) { b.click(); } await sleep(60); return !!b && K.shown('V_NAME'); });
      await K.keeps('gkMove', async function () { var o0 = shownNames().join(); return (await choose(K.th('V_AMOUNT'), 'move-right')) && shownNames().join() !== o0; });
      await K.keeps('gkShowHere', async function () { return (await chooseIn(K.th('V_NAME'), 'show', 'show-0')) && K.shown('H_TEXT'); });
      await K.keeps('gkShowAll', async function () { return (await chooseIn(K.th('V_NAME'), 'show', 'showAll')) && K.shown('H_JSON') && K.shown('H_CODE'); });
      // the table now wider than its box: a hidden column, the box scrolled sideways (its sideways place stays too)
      await K.keeps('gkSide', async function () { return (await choose(K.th('H_NUM'), 'hide')) && !K.shown('H_NUM'); }, { side: true });
      await K.keeps('gkOnly', async function () { return (await chooseIn(K.th('V_NAME'), 'show', 'only')) && shownNames().join() === 'V_NAME'; });
      await chooseIn(K.th('V_NAME'), 'show', 'showAll'); await sleep(800);
      // a cell's menu: the row right-clicked, in the middle of the box
      await K.keeps('gkCell', async function (row) { var c = K.cellIn(row, 'V_DATE'); return !!c && (await choose(c, 'hide')) && !K.shown('V_DATE'); }, { row: function (rows) { return rows[Math.floor(rows.length / 2)]; } });
      // Column Organization: a column unticked, another moved to the start, Apply
      await K.keeps('gkOrg', async function () {
        var h0 = window.__HC_HIDES || 0, o0 = shownNames().join();
        A().openSettings();
        await until(function () { return !!spItem('V_LINK') && !!spItem('V_STATUS'); }, 4000);
        var ck = spItem('V_LINK') ? spItem('V_LINK').querySelector('.sp-col-check') : null;
        if (ck && ck.checked) { ck.click(); }
        var dr = spDrag('V_STATUS', 'V_ID');
        await sleep(120);
        var ap = document.getElementById('spApply'), en = !!ap && !ap.disabled;
        if (ap) { ap.click(); }
        await until(function () { return (window.__HC_HIDES || 0) > h0; }, 8000);
        await sleep(100);
        R.info.org = { drag: dr, en: en, o0: o0, o1: shownNames().join() };
        return dr && en && !K.shown('V_LINK') && shownNames()[0] === 'V_STATUS';
      });
      // Stacked: a group's own box, from its heading
      var sb = K.wrap(K.P) ? K.wrap(K.P).querySelector(':scope > .group-header') : null;
      var st = sb ? await choose(sb, 'gStacked') : false;
      await until(function () { return !glOn(); }, 5000); await sleep(600);
      R.info.stacked = { sw: st, on: glOn(), layout: L() };
      await K.keeps('gkStacked', async function () { return (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME'); }, { into: true });
      // ...its Undo, the column's width set so that its rows are tall, the page scrolled too: a browser that holds both scrolls by
      // itself corrects twice for what changes height a frame after the redraw
      window.Penumbra.colWidthsHost.setUser('V_NAME', 48); window.Penumbra.colWidths.apply(); await sleep(300);
      await K.keeps('gkStkUndo', async function () {
        var b = undoBtn(/Hid V_NAME/);
        if (b) { b.click(); }
        await sleep(100);
        R.info.stkPage = [window.scrollY, document.documentElement.scrollHeight - window.innerHeight];
        return !!b && K.shown('V_NAME');
      }, { into: true });
      // (2026-12-16, hssweep) ...from a group that shows its last rows only, another one filling the window: the row kept is
      // the group's the menu was opened in, not the bigger one's
      await K.keeps('gkStkPart', async function () {
        var h = window.innerHeight, me = K.box(K.P).getBoundingClientRect();
        R.info.parts = [Math.round(me.bottom), K.wraps().filter(function (w) { return K.pathOf(w) !== K.P && w.querySelector(':scope > .group-content > table'); }).map(function (w) { var q = w.querySelector(':scope > .group-content').getBoundingClientRect(); return Math.round(Math.min(q.bottom, h) - Math.max(q.top, 0)); })];
        return me.bottom < 200 && Math.max.apply(null, R.info.parts[1]) > me.bottom + 60 && (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME');
      }, { part: 130 });
      // (2026-12-17, hssweep) ...and a redraw that names no row - a sort order set on the column the view is grouped by - with no active
      // cell in sight: the groups come in another order, and the page stays where it is (it went after the first row in sight)
      if (window.Penumbra.cellSel) { window.Penumbra.cellSel.leave(); }
      var b0 = topKeys().join(), w3 = tops()[2], y3 = null; window.scrollTo(0, Math.round(w3.getBoundingClientRect().top + window.scrollY - 120)); await sleep(300); y3 = window.scrollY;
      var first = K.pathOf(tops()[0]), seen3 = K.wraps().filter(function (w) { var q = w.getBoundingClientRect(); return q.bottom > 130 && q.top < window.innerHeight; }).length, nameless = window.Penumbra.colMenu.place();
      window.Penumbra.setColOpt('H_GROUP', 'sortOrder', { values: topKeys().slice().reverse(), preset: null }); await sleep(900);
      R.info.order = { before: b0, after: topKeys().join(), y: [y3, window.scrollY], groups: seen3, place: nameless && { path: nameless.path, n: nameless.n } };
      R.chk.gkNoName = seen3 >= 1 && y3 > 200 && topKeys().join() !== b0 && K.pathOf(tops()[0]) !== first && nameless === null && Math.abs(window.scrollY - y3) <= 2;
    },
    // (glkeep) ...and the List layout's other redraws that leave the groups and their rows as they are: a column hidden with a
    // sort on and a search typed (the groups are drawn whole, then filtered again a moment later) and its Undo, a sort order set
    // on the column the view is grouped by (main.js _csApplyToCurrentView), Quick actions' Reset all columns, and a column
    // hidden while a branch of a two-level grouping is drawn as one table.
    ggkeep2: async function () {
      var K = gkKit(), GL = window.Penumbra && window.Penumbra.groupList;
      await K.list();
      var rep = shownNames().join(), bands0 = topKeys().join();
      R.info.sort = [await choose(K.th('V_AMOUNT'), 'sortAsc'), A().sortKeys().join()];
      await K.search("V_STATUS != 'Open'");
      var bx = K.box(K.P);
      R.info.flt = { kept: bx ? bx.querySelectorAll('tr[data-row-index]:not(.search-hidden)').length : 0, out: bx ? bx.querySelectorAll('tr[data-row-index].search-hidden').length : 0 };
      var filtered = function () { var b = K.box(K.P); return !!b && R.info.flt.out > 3 && b.querySelectorAll('tr[data-row-index].search-hidden').length === R.info.flt.out; };
      await K.keeps('gkFlt', async function () { var r = (await choose(K.th('V_DATE'), 'hide')) && !K.shown('V_DATE'); await until(filtered, 4000); return r && filtered() && A().sortKeys().join() === 'V_AMOUNT'; });
      await K.keeps('gkFltUndo', async function () { var b = undoBtn(/Hid V_DATE/); if (b) { b.click(); } await until(filtered, 4000); return !!b && K.shown('V_DATE') && filtered(); });
      // ...and where the browser leaves the box as it is when the search run again takes rows out above this one
      await K.keeps('gkFltNoAnc', async function () { var r = (await choose(K.th('V_DATE'), 'hide')) && !K.shown('V_DATE'); await until(filtered, 4000); return r && filtered(); }, { noAnc: true });
      var ub = undoBtn(/Hid V_DATE/); if (ub) { ub.click(); }
      await until(function () { return K.shown('V_DATE') && filtered(); }, 4000);
      await K.search('');
      // a sort order on the grouping column: the bands in that order, the group and its rows the same
      await K.keeps('gkOrder', async function () {
        window.Penumbra.setColOpt('H_GROUP', 'sortOrder', { values: ['West', 'South', 'North', 'East', 'Central'], preset: null });
        await sleep(300);
        R.info.bands = [bands0, topKeys().join()];
        return topKeys().join() !== bands0 && topKeys()[0] === 'West';
      });
      // Reset all columns: a column hidden, one given a width, the sort order above
      await choose(K.th('V_LINK'), 'hide');
      window.Penumbra.colWidthsHost.setUser('V_NAME', 90); window.Penumbra.colWidths.apply(); await sleep(500);
      await K.keeps('gkReset', async function () { var was = K.shown('V_LINK'); A().resetAll(); await sleep(300); return !was && shownNames().join() === rep && topKeys().join() === bands0; });
      // the rows tall by one narrow column, one of them under the heading (its foot 3 px above the heading's): the column hidden,
      // every row is lower, and the row kept is the first in sight, not that one
      window.Penumbra.colWidthsHost.setUser('V_NAME', 48); window.Penumbra.colWidths.apply(); await sleep(600);
      var rowH = function () { var b = K.box(K.P), t = b ? b.querySelector('tr[data-row-index]') : null; return t ? Math.round(t.getBoundingClientRect().height) : 0; };
      await K.keeps('gkTall', async function () {
        var h0 = rowH(), r = (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME');
        await sleep(100);
        R.info.tallH = [h0, rowH()];
        return r && h0 > rowH() + 5;
      }, { at: function (bx) {
        var h = K.th('V_NAME').getBoundingClientRect().bottom, r = bx.querySelectorAll('tr[data-row-index]')[30];
        return r ? Math.round(bx.scrollTop + r.getBoundingClientRect().bottom - h + 3) : 0;
      } });
      // ...and its Undo: the rules for the widths are of the columns shown and come a frame after a redraw. Until then the column
      // is at its share of the table and its rows are low (no help from the browser here: its scroll anchoring hides it)
      await K.keeps('gkTallUndo', async function () {
        var h0 = rowH(), b = undoBtn(/Hid V_NAME/);
        if (b) { b.click(); }
        await sleep(100);
        R.info.tallUndoH = [h0, rowH()];
        return !!b && K.shown('V_NAME') && rowH() > h0 + 5;
      }, { noAnc: true });
      // a level below: the branch selected, its groups' tables drawn as one in its box. The List layout puts that box's scroll
      // back by itself (grouplist.js mScroll), so the column hidden is the one that makes its rows tall: at the same scroll
      // another row would be on top
      var band = K.wrap(K.P).querySelector(':scope > .group-header');
      R.info.add = await chooseIn(band, 'gAdd', 'gadd:V_STATUS');
      await until(function () { return levelsNow() === 'H_GROUP,V_STATUS'; }, 8000); await sleep(500);
      if (GL && K.wrap(K.P)) { GL.selectGroup(K.wrap(K.P)); }
      await sleep(600);
      var merged = function () { var w = K.wrap(K.P); return !!w && glOn() && w.classList.contains('pnb-gl-merge') && w.classList.contains('pnb-gl-sel'); };
      R.info.merged = [levelsNow(), merged()];
      await K.keeps('gkMerged', async function () {
        var m0 = merged(), h0 = rowH(), r = (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME');
        await sleep(100);
        R.info.rowH = [h0, rowH()];
        return r && m0 && merged() && h0 > rowH() + 5;
      });
    },
    // (glkeep) ...and a group that shows its first rows only (js/penumbra_groupcap.js, at 50 here) and was asked for more: the rows
    // past the first 50 are still shown after a column change, the reader's among them; the same with a search typed, whose rows
    // the group is drawn without at first
    ggkcap: async function () {
      var K = gkKit(), P = window.Penumbra, GC = P && P.groupCap, GL = P && P.groupList;
      await K.list();
      P.groupByColumn('H_GROUP2');
      await until(function () { return levelsNow() === 'H_GROUP2'; }, 8000); await sleep(600);
      var best = null;
      K.wraps().forEach(function (w) { var n = w.querySelectorAll(':scope > .group-content > table > tbody > tr[data-row-index]').length; if (!best || n > best.n) { best = { n: n, p: K.pathOf(w) }; } });
      K.P = best ? best.p : null;
      if (GL && K.P !== null) { GL.select(K.P); }
      await sleep(600);
      var cap = function () { var g = GC ? GC.state().groups.filter(function (x) { return x.path === K.P; })[0] : null; return g ? g.shown + '/' + g.of : 'none'; };
      var more = async function () { var b = K.box(K.P), x = b ? b.querySelector('.pnb-gcap-btn') : null; if (x) { x.click(); } await sleep(300); return !!x; };
      // the place of the row under test among those the search keeps: past the first 50
      var nth = function (row) { return Array.prototype.filter.call(row.parentNode.rows, function (r) { return !r.classList.contains('search-hidden'); }).indexOf(row) + 1; };
      var low = { at: function (bx) { return bx.scrollHeight - bx.clientHeight - 120; } };
      var c0 = cap(), m1 = await more(), c1 = cap(), at1 = 0;
      R.info.cap = [best, c0, m1, c1];
      await K.keeps('gkCap', async function (row) { at1 = nth(row); return (await choose(K.th('V_NAME'), 'hide')) && !K.shown('V_NAME') && c0 !== c1 && cap() === c1 && at1 > 50; }, low);
      await K.search("V_STATUS != 'Open'");
      var c2 = cap(), m2 = await more(), c3 = cap(), at2 = 0, out = K.box(K.P).querySelectorAll('tr.search-hidden').length;
      var filtered = function () { var b = K.box(K.P); return !!b && out > 3 && b.querySelectorAll('tr.search-hidden').length === out; };
      await K.keeps('gkCapFlt', async function (row) { at2 = nth(row); var r = (await choose(K.th('V_DATE'), 'hide')) && !K.shown('V_DATE'); await until(filtered, 4000); return r && filtered() && c2 !== c3 && cap() === c3 && at2 > 50; }, low);
      R.info.capFlt = [c2, m2, c3, cap(), at1, at2, out];
    },
    // (glkeep) ...and the journal's two: the bands ranked by a toggle's marks, put in order once the marks land (the harness's
    // server holds them back until __jrnGo), and a toggle column the group tables lack (its setup gained one).
    ggkjrn: async function () {
      var K = gkKit(), J1 = '__JOURNAL_TOGGLE__toggle1';
      var jn = function () { var b = K.box(K.P), h = b ? b.querySelector('thead') : null; return h ? h.querySelectorAll('th[data-column^="__JOURNAL_TOGGLE__"]').length : -1; };
      R.info.jcol = await until(function () { return !!document.querySelector('#groupedResultsContainer th[data-column="' + J1 + '"]'); }, 15000);
      await K.list();
      await K.keeps('gkRank', async function () {
        var o0 = topKeys(), last = o0[o0.length - 1], bxs = gw(last).querySelectorAll('.journal-toggle-box'), marks = {};
        for (var i = 0; i < 3 && i < bxs.length; i++) { marks[bxs[i].getAttribute('data-row-key')] = { by: 'kim', at: '2026-12-01 09:00:00' }; }
        window.__jrnMarks = { toggle1: marks, toggle2: {} };
        window.__jrnGo = true;
        await until(function () { return topKeys()[0] === last; }, 8000);
        R.info.rank = { o0: o0.join(), o1: topKeys().join(), marks: Object.keys(marks).length };
        return Object.keys(marks).length === 3 && topKeys()[0] === last && o0.length > 2;
      });
      await K.keeps('gkJrnCol', async function () {
        var n0 = jn();
        window._penumbraJournalToggles.push({ key: 'toggle2', label: 'Checked' });
        window.Penumbra.applyJournalToggles();
        var r = await until(function () { return jn() === 2; }, 8000);
        R.info.jcols = [n0, jn()];
        return n0 === 1 && r;
      });
    },
    // (glkeep) ...and a snapshot comparison's groups in the List layout: drawn again a moment after a column's place, format or
    // summary changes (main.js _rerunActiveComparison). The live rows against a snapshot of them - two rows new, one gone, the
    // rest the same -, then two snapshots against each other (the other renderer).
    ggkcmp: async function () {
      var K = gkKit(), GL = window.Penumbra && window.Penumbra.groupList, X = window.__GKX || {}, CS = window.Penumbra.cellSel;
      var cont = function () { return document.getElementById('snapshotComparisonContainer'); };
      var spItem = function (n) { return Array.prototype.filter.call(document.querySelectorAll('#spColumnList .sp-col-item'), function (el) { return el.getAttribute('data-colname') === n; })[0] || null; };
      // the comparison drawn again by act, done when its loading cover goes
      var again = async function (act) {
        var h0 = window.__HC_HIDES || 0, c0 = cont(), r = await act();
        await until(function () { return !!cont() && cont() !== c0 && (window.__HC_HIDES || 0) > h0; }, 10000);
        return r && !!cont() && cont() !== c0;
      };
      // Column Organization: a column's box ticked or unticked, Apply
      var org = function (n, on) {
        return again(async function () {
          A().openSettings();
          await until(function () { return !!spItem(n); }, 4000);
          var ck = spItem(n) ? spItem(n).querySelector('.sp-col-check') : null;
          if (ck && ck.checked !== on) { ck.click(); }
          await sleep(120);
          var ap = document.getElementById('spApply'), en = !!ap && !ap.disabled;
          if (ap) { ap.click(); }
          return en;
        });
      };
      var has = function (n) { var h = K.th(n); return !!h && h.getClientRects().length > 0; };
      var open = async function (run) {
        run();
        await until(function () { return document.body.classList.contains('snapshot-comparison-active') && !!cont() && cont().querySelectorAll(':scope > .group-wrapper').length === 3; }, 20000);
        await sleep(600);
        K.P = 'Unchanged Rows';
        if (GL) { GL.select(K.P); }
        await sleep(600);
        var w = K.wrap(K.P);
        return { groups: cont() ? Array.prototype.map.call(cont().querySelectorAll(':scope > .group-wrapper'), function (x) { return x.getAttribute('data-group-key'); }).join() : null,
                 on: glOn(), sel: !!w && w.classList.contains('pnb-gl-sel'), rows: w ? w.querySelectorAll('tr[data-pnb-src-index]').length : 0 };
      };
      ['action_overlay', 'manageSnapshotsLightbox'].forEach(function (id) { if (!document.getElementById(id)) { $('body').append('<div id="' + id + '"></div>'); } });
      if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
      await K.list();
      var all = (X.rows ? X.rows() : []).map(function (m) { var o = {}; m.forEach(function (v, k) { if (k !== '#') { o[k] = v; } }); return o; }), fake = {};
      Object.keys(all[0] || {}).forEach(function (k) { fake[k] = 'zz-gone'; });
      var pack = function (rows) { return X.pack(JSON.stringify(rows.map(function (r) { return { rowData: r }; }))); };
      R.info.live = await open(function () { X.run({ compressedData: pack(all.slice(2).concat([fake])), name: 'harness' }); });
      await K.keeps('gkCmp', async function () { var h0 = has('V_LINK'); return h0 && (await org('V_LINK', false)) && !has('V_LINK'); });
      await K.keeps('gkCmpFmt', async function () {
        return again(async function () { window.Penumbra.setColOpt('V_AMOUNT', 'format', 'number:2'); return true; });
      });
      // sorted by a heading: it comes back as first drawn, the row the reader had clicked in followed to its place there
      K.th('V_AMOUNT').click(); await sleep(500);
      var nth = function (r) { return $(r.parentNode).data('original-rows').indexOf(r); };
      await K.keeps('gkCmpSort', async function (row) {
        var b = row.parentNode, moved = Array.prototype.indexOf.call(b.rows, row) !== nth(row);
        if (CS) { CS.activate(K.cellIn(row, 'V_NAME')); }
        R.info.sorted = [Array.prototype.indexOf.call(b.rows, row), nth(row)];
        return moved && (await org('V_DATE', false)) && !has('V_DATE');
      }, { row: function (rows) { return rows.slice(2, -2).filter(function (r) { var n = nth(r); return n > 70 && n < 220; })[0] || null; } });   // (fully in sight: a click in a row half under the heading scrolls it out first)
      var snap = function (rows, name, age) {
        return { name: name, timestamp: Date.now() - age * 86400000, searchTerm: '', prompts: [], tables: '', notes: '', columnNames: Object.keys(all[0]), compressedData: pack(rows) };
      };
      R.info.ab = await open(function () { X.ab(snap(all.slice(2).concat([fake]), 'A', 5), snap(all, 'B', 1), ['V_ID']); });
      await K.keeps('gkCmpAb', async function () { var h0 = has('V_LINK'); return !h0 && (await org('V_LINK', true)) && has('V_LINK'); });
      // ...with a search typed, run again in the new rows
      var out = function () { var b = K.box(K.P); return b ? b.querySelectorAll('tr[data-pnb-src-index].search-hidden').length : 0; };
      window.Penumbra.findHost.runSearch("V_STATUS != 'Open'");
      await until(function () { return out() > 0; }, 8000); await sleep(400);
      var n0 = out();
      R.info.abFlt = n0;
      await K.keeps('gkCmpAbFlt', async function () { var r = await org('V_DATE', true); await until(function () { return out() === n0; }, 4000); return r && has('V_DATE') && n0 > 20 && out() === n0; }, { noAnc: true });
    },
    mselm: async function () {
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
        var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
      }
      if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000))) throw new Error('no cell selection module');
      var CS = window.Penumbra.cellSel;
      function lab(el) { var x = el && el.querySelector('.pnb-hm-label'); return x ? x.textContent : ''; }
      function noteOf(el) { var x = el && el.querySelector('.pnb-hm-note'); return x ? x.textContent : ''; }
      function lastClip() { return window.__clip.length ? window.__clip[window.__clip.length - 1] : null; }
      function press(el) { if (el) el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })); }
      function clickIt(el) { if (!el) return false; press(el); el.click(); return true; }   // (a mutant may take the item away: the checks go red, not the scenario)
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length && !!tr.querySelector('td[data-column]'); }); }
      function cellIn(tr, name) { var t = fth(name); return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      try { localStorage.removeItem('penumbra_cellsel_stats'); } catch (e0) { }
      var trs = visTrs(), c1 = cellIn(trs[0], 'V_AMOUNT'), c2 = cellIn(trs[1], 'V_AMOUNT'), c3 = cellIn(trs[2], 'V_AMOUNT');
      CS.select([{ a: c1, b: c3 }]); await sleep(150);
      closeMenu(); rclick(c2);
      var m = menu(), a0 = acts(), sumIt = item('selStat-sum'), roSum = document.querySelector('#pnbCellSelReadout .pnb-csel-v[data-k="sum"]');
      var sumV = noteOf(sumIt);
      R.info.m = { acts: a0, cls: m && m.className, sum: sumV, ro: roSum && roSum.textContent };
      R.chk.smOpens = !!m && m.classList.contains('pnb-hm-sel') && a0[0] === 'selStat-sum';
      R.chk.smFigures = ['selStat-sum', 'selStat-avg', 'selStat-count', 'selStat-min', 'selStat-max', 'selStat-median', 'selStat-distinct', 'selStat-numbers'].every(function (x) { return a0.indexOf(x) >= 0; })
        && !!roSum && sumV === roSum.textContent;
      R.chk.smOrder = a0.slice(-8).join() === 'selCopy,selFilter,selExclude,selRow,selColumn,selTable,selClear,selOther';   // (2026-12-04, selline) the row first, as every table menu lists the two
      // a figure: copied, the selection stays (a press inside the menu keeps it)
      clickIt(sumIt); await sleep(300);
      R.info.statCopy = { clip: lastClip(), count: CS.count() };
      R.chk.smStatCopies = !!sumIt && lastClip() === sumV && CS.count() === 3;
      // Copy all figures: a label and a value on each line
      closeMenu(); if (CS.count() !== 3) { CS.select([{ a: c1, b: c3 }]); await sleep(100); }
      rclick(c2); var ca = item('selStatsCopy'); var caOk = clickIt(ca); await sleep(300);
      var txt = String(lastClip() || '');
      R.info.copyAll = txt.slice(0, 200);
      R.chk.smCopyAll = caOk && /^Sum\t/.test(txt) && txt.split('\n').length === 8 && txt.indexOf('\nMedian\t') > 0 && txt.indexOf('\nDistinct\t') > 0;
      // Show in the status bar: Median on - ticked in place, the menu stays, the readout shows it - then off again
      closeMenu(); rclick(c2); sub('selStatsShow'); await sleep(100);
      var md = item('selShow-median'); clickIt(md); await sleep(200);
      var md2 = item('selShow-median');
      R.info.show = { menu: !!menu(), checked: md2 && md2.getAttribute('aria-checked'), ro: !!document.querySelector('#pnbCellSelReadout .pnb-csel-median'), count: CS.count(), stored: localStorage.getItem('penumbra_cellsel_stats') };
      R.chk.smShowStays = !!menu() && !!md2 && md2.getAttribute('aria-checked') === 'true' && !!document.querySelector('#pnbCellSelReadout .pnb-csel-median') && CS.count() === 3;
      if (md2) { md2.click(); } await sleep(150);
      R.chk.smShowOff = !document.querySelector('#pnbCellSelReadout .pnb-csel-median') && !!item('selShow-median') && item('selShow-median').getAttribute('aria-checked') === 'false';
      try { localStorage.removeItem('penumbra_cellsel_stats'); } catch (e1) { }
      closeMenu();
      // Select this column, this row; Clear
      if (CS.count() !== 3) { CS.select([{ a: c1, b: c3 }]); await sleep(100); }
      rclick(c2); var col = item('selColumn'); clickIt(col); await sleep(300);
      var wantCol = visTrs().filter(function (tr) { return !!cellIn(tr, 'V_AMOUNT'); }).length;
      R.info.col = { count: CS.count(), want: wantCol };
      R.chk.smColumn = wantCol > 3 && CS.count() === wantCol && CS.active() === c2;
      closeMenu(); rclick(c2); var rw = item('selRow'); clickIt(rw); await sleep(300);
      var wantRow = Array.prototype.filter.call(c2.parentNode.cells, function (td) { return td.getAttribute('data-column') !== '#' && td.style.display !== 'none' && td.getClientRects().length > 0; }).length;
      R.info.row = { count: CS.count(), want: wantRow };
      R.chk.smRow = wantRow > 2 && CS.count() === wantRow;
      closeMenu(); rclick(c2); var cl = item('selClear'); var clOk = clickIt(cl); await sleep(200);
      R.chk.smClear = clOk && CS.count() === 0;
      // the column's own menu, last
      CS.select([{ a: c1, b: c3 }]); await sleep(100);
      closeMenu(); rclick(c2); var ot = item('selOther'), otL = lab(ot); clickIt(ot); await sleep(150);
      var a1 = acts();
      R.info.other = { label: otL, acts: a1.slice(0, 6) };
      R.chk.smOther = /^Column menu: .+\.\.\.$/.test(otL) && a1.indexOf('filterMenu') >= 0 && a1.indexOf('sortAsc') >= 0 && !!menu() && !menu().classList.contains('pnb-hm-sel');
      closeMenu();
      // the readout in the status bar: the same menu
      CS.select([{ a: c1, b: c3 }]); await sleep(150);
      var ro = document.getElementById('pnbCellSelReadout');
      if (ro) { rclick(ro); }
      R.chk.smReadout = !!ro && !!menu() && menu().classList.contains('pnb-hm-sel') && !!item('selStat-sum');
      closeMenu(); CS.clear();
      // (2026-11-24, cselsweep) Esc closes the menu and leaves the selection; the status-bar ticks are checkboxes; the
      // menu goes with its selection
      CS.select([{ a: c1, b: c3 }]); await sleep(120);
      rclick(c2); await sleep(50);
      var hadMenu = !!menu();
      keyOn('Escape'); await sleep(80);
      R.info.esc = { hadMenu: hadMenu, menu: !!menu(), count: CS.count() };
      R.chk.smEscKeeps = hadMenu && !menu() && CS.count() === 3;
      closeMenu(); if (CS.count() !== 3) { CS.select([{ a: c1, b: c3 }]); await sleep(100); }
      rclick(c2); sub('selStatsShow'); await sleep(100);
      var tk = item('selShow-sum');
      R.info.role = tk && tk.getAttribute('role');
      R.chk.smTickRole = !!tk && tk.getAttribute('role') === 'menuitemcheckbox' && tk.getAttribute('aria-checked') === 'true';
      closeMenu();
      rclick(c2); await sleep(50);
      var open1 = !!menu();
      CS.clear(); await sleep(50);
      R.chk.smClosesWithSel = open1 && !menu();
      closeMenu(); CS.clear();
    },
    // (2026-12-16, headsel) Whole columns selected by their headings (a drag across them, Ctrl+click): the selection's menu, on
    // those headings too - Copy these columns, Copy the cells on screen, Hide these columns, Show only these columns - the copy of
    // every row, Delete's one question for them all, a column's own Copy > This entire column; greyed, left out or marked where
    // a column's own Hide is.
    mselcols: async function () {
      var K = await hsKit(), CS = K.CS, CM = window.Penumbra.colMenu, order0 = K.shownIds().join(), admin0 = window.penumbra_vars.isAdmin;
      var nAll = window.__rowsFixture.length, nPage = K.trs().length;
      // a right-click on a heading of three columns selected: the selection's menu, what it counts, what it offers
      var n3 = await K.drag('V_NAME', 'V_DATE');
      var prevented = rclick(fth('V_AMOUNT'));
      var a0 = acts(), m = menu();
      R.info.open = { n: n3, page: nPage, title: K.title(), stats: K.stats(), acts: a0, labels: ['selCopyCols', 'selCopy', 'selHideCols', 'selOnlyCols', 'selOther'].map(function (x) { return K.lab(item(x)) + '|' + K.note(item(x)); }) };
      R.chk.mcOpens = n3 === 3 * nPage && prevented && !!m && m.classList.contains('pnb-hm-sel') && K.title() === '3 columns selected' && K.stats() === 'The figures cover the rows on screen; a copy takes all ' + nAll + ' rows';
      R.chk.mcItems = a0.slice(-10).join() === 'selCopyCols,selCopy,selWidth,selHideCols,selOnlyCols,selRow,selColumn,selTable,selClear,selOther' && a0.indexOf('selFilter') < 0 && a0[0] === 'selStat-sum';
      R.chk.mcLabels = K.lab(item('selCopyCols')) === 'Copy these columns' && K.note(item('selCopyCols')) === 'Ctrl+C' && K.lab(item('selCopy')) === 'Copy the cells on screen' && K.note(item('selCopy')) === (3 * nPage).toLocaleString('en-US') + ' cells' &&
        K.lab(item('selHideCols')) === 'Hide these columns' && K.lab(item('selOnlyCols')) === 'Show only these columns' && K.lab(item('selOther')) === 'Column menu: V_AMOUNT...';
      // ...with the pager on the page (this harness has none): "this page"
      closeMenu(); var pgr = document.createElement('button'); pgr.id = 'nextPageBtn'; pgr.textContent = '>'; document.body.appendChild(pgr);
      rclick(fth('V_AMOUNT'));
      R.chk.mcPage = K.stats() === 'The figures cover this page; a copy takes all ' + nAll + ' rows';
      closeMenu(); pgr.remove(); rclick(fth('V_AMOUNT'));
      // Select this row has no row on a heading: greyed, with its reason; on a cell of theirs it has one
      var rowHead = item('selRow').getAttribute('aria-disabled') === 'true';
      closeMenu(); rclick(K.cell(3, 'V_AMOUNT'));
      var a1 = acts();
      R.chk.mcOnCell = rowHead && a1.join() === a0.join() && menu().classList.contains('pnb-hm-sel') && item('selRow').getAttribute('aria-disabled') !== 'true';
      closeMenu();
      // a heading that is none of them: its own menu, the selection left alone
      rclick(fth('V_STATUS'));
      R.chk.mcOutside = !!menu() && !menu().classList.contains('pnb-hm-sel') && acts().indexOf('sortAsc') >= 0 && CS.count() === n3;
      closeMenu();
      // one column selected: its heading keeps its own menu; a cell of it opens the selection's, in the singular
      var n1 = await K.drag('V_NAME', 'V_AMOUNT', 'V_NAME');
      rclick(fth('V_NAME'));
      var own = !!menu() && !menu().classList.contains('pnb-hm-sel');
      closeMenu(); rclick(K.cell(2, 'V_NAME'));
      R.info.single = { n: n1, title: K.title(), acts: acts().slice(-12), labs: ['selCopyCols', 'selHideCols', 'selOnlyCols'].map(function (x) { return K.lab(item(x)); }) };
      R.chk.mcOne = n1 === nPage && own && K.title() === '1 column selected' && K.lab(item('selCopyCols')) === 'Copy this column' && K.lab(item('selHideCols')) === 'Hide this column' && K.lab(item('selOnlyCols')) === 'Show only this column' && !!item('selFilter');
      closeMenu();
      // the last item: the heading's own column menu
      await K.drag('V_NAME', 'V_DATE'); rclick(fth('V_AMOUNT'));
      await K.run('selOther'); var a2 = acts();
      R.chk.mcOther = !!menu() && !menu().classList.contains('pnb-hm-sel') && a2.indexOf('hide') >= 0 && a2.indexOf('sortAsc') >= 0 && a2.indexOf('cellCopy') < 0;
      closeMenu();

      // the copies: every row with the headings; the cells on screen
      await K.drag('V_ID', 'V_AMOUNT'); rclick(fth('V_NAME'));
      var g1 = await K.copied(function () { return K.run('selCopyCols'); });
      var L = g1.text.split('\r\n'), fx = window.__rowsFixture;
      R.info.copy = { lines: L.length, head: L[0], last: L[L.length - 1], toast: lastToast(), kept: CS.count() };
      R.chk.mcCopy = L.length === nAll + 1 && L[0] === 'V_ID\tV_NAME\tV_AMOUNT' && L[nAll] === [fx[nAll - 1].V_ID, fx[nAll - 1].V_NAME, fx[nAll - 1].V_AMOUNT].join('\t') && lastToast() === 'Copied 3 columns with their headings: all ' + nAll + ' rows' && CS.count() === 3 * nPage;
      rclick(fth('V_NAME'));
      var g2 = await K.copied(function () { return K.run('selCopy'); });
      R.chk.mcCells = g2.text.split('\r\n').length === nPage && g2.text.indexOf('V_ID') < 0 && g2.text.split('\r\n')[0].split('\t').length === 3;
      // a cell's own menu while several are selected: Copy > The selected columns (the press on it ends the selection first)
      rclick(K.cell(1, 'V_NAME')); await K.run('selOther'); sub('copyMenu'); await sleep(80);
      var cl = subActs();
      R.info.cellList = cl;
      var g3 = await K.copied(function () { return K.run('selCopyCols'); });
      R.chk.mcCellList = cl[0] === 'selCopyCols' && cl.indexOf('selCopy') < 0 && cl.indexOf('copyColumn') > 0 && g3.text === g1.text;
      closeMenu(); CS.clear();
      // a column's own Copy list: This entire column - on a heading, on a cell, with nothing selected; not for the row numbers
      rclick(fth('V_STATUS')); sub('copyMenu'); await sleep(80);
      var hl = subActs(), ce = item('copyColumn'), ceL = K.lab(ce);
      var g4 = await K.copied(function () { return K.run('copyColumn'); });
      closeMenu(); rclick(K.cell(4, 'V_AMOUNT')); sub('copyMenu'); await sleep(80);
      var g5 = await K.copied(function () { return K.run('copyColumn'); });
      closeMenu(); rclick(fth('#')); var hashCol = !!item('copyColumn') || (sub('copyMenu') && subActs().indexOf('copyColumn') >= 0);
      R.info.entire = { list: hl, label: ceL, lines: [g4.text.split('\r\n').length, g5.text.split('\r\n').length], heads: [g4.text.slice(0, 12), g5.text.slice(0, 12)], toast: lastToast() };
      R.chk.mcEntire = ceL === 'This entire column' && hl.indexOf('copyColumn') === hl.indexOf('copyName') + 1 && g4.text.split('\r\n').length === nAll + 1 && g4.text.indexOf('V_STATUS\r\n') === 0 &&
        g5.text.split('\r\n').length === nAll + 1 && g5.text.indexOf('V_AMOUNT\r\n') === 0 && !hashCol && CS.count() === 0;
      closeMenu();

      // Hide these columns: all of them, one notice, one Undo; the focus on the cell that takes the active one's place (Ctrl+click
      // last on V_DATE: the active cell is in the last of them)
      await K.drag('V_NAME', 'V_AMOUNT'); await K.ctrl('V_DATE'); var act = CS.active(), tr = act && act.parentNode;
      rclick(fth('V_AMOUNT')); await K.run('selHideCols');
      var ub = undoBtn(/Hid V_NAME, V_AMOUNT and V_DATE\./), nx = CS.active();
      R.info.hide = { shown: K.shownNames(), toast: lastToast(), undo: !!ub, active: nx && nx.getAttribute('data-column') };
      R.chk.mcHide = K.shownNames().join() === 'V_ID,V_LINK,V_STATUS' && !!ub && CS.count() === 0 && !document.querySelector('th.pnb-csel-th');
      R.chk.mcHideFocus = !!nx && nx === K.cellOf(tr, 'V_LINK') && document.activeElement === nx;
      if (ub) { ub.click(); } await sleep(400);
      R.chk.mcHideUndo = !!ub && K.shownIds().join() === order0;
      // Show only these: the others go, and come back with Undo. Past three names, how many
      await K.drag('V_AMOUNT', 'V_DATE'); rclick(fth('V_DATE')); await K.run('selOnlyCols');
      ub = undoBtn(/Showing only V_AMOUNT and V_DATE\./);
      R.info.only = { shown: K.shownNames(), toast: lastToast(), active: CS.active() && CS.active().getAttribute('data-column') };
      R.chk.mcOnly = K.shownNames().join() === 'V_AMOUNT,V_DATE' && !!ub && !!CS.active() && CS.active().getAttribute('data-column') === K.id('V_AMOUNT');
      if (ub) { ub.click(); } await sleep(400);
      var back = K.shownIds().join() === order0;
      await K.drag('V_ID', 'V_DATE'); rclick(fth('V_ID')); await K.run('selHideCols');
      ub = undoBtn(/Hid 4 columns\./);
      R.chk.mcOnlyUndo = back && !!ub && K.shownNames().join() === 'V_LINK,V_STATUS';
      if (ub) { ub.click(); } await sleep(400);
      // every column selected: both greyed, with the reason; Delete says it
      await K.drag('V_ID', 'V_STATUS'); rclick(fth('V_ID'));
      var gh = item('selHideCols'), go = item('selOnlyCols');
      R.info.grey = [gh && gh.getAttribute('title'), go && go.getAttribute('title')];
      R.chk.mcGrey = [gh, go].every(function (x) { return !!x && x.getAttribute('aria-disabled') === 'true'; }) && K.tip(gh) === 'One column at least stays shown' && K.tip(go) === 'They are the only columns shown';
      closeMenu(); window.__toasts.length = 0;
      K.focusActive(); var evL = K.key('Delete'); await sleep(100);
      R.chk.mcDelLast = evL.defaultPrevented && !menu() && /One column at least stays shown\./.test(lastToast()) && K.shownIds().join() === order0;

      // Delete with several: one question, Enter hides them all, the focus goes on along the row
      await K.drag('V_NAME', 'V_AMOUNT'); await K.ctrl('V_LINK'); tr = CS.active() && CS.active().parentNode;
      K.focusActive(); var evD = K.key('Delete'); await sleep(100);
      var q = K.title(), hi = item('hideSel');
      R.info.del = { title: q, lab: K.lab(hi), tip: K.tip(hi), n: CS.count() };
      K.key('Enter'); await sleep(400);
      ub = undoBtn(/Hid V_NAME, V_AMOUNT and V_LINK\./);
      nx = CS.active();
      R.info.del2 = { shown: K.shownNames(), active: nx && nx.getAttribute('data-column') };
      R.chk.mcDel = evD.defaultPrevented && q === 'Hide 3 columns?' && R.info.del.lab === 'Hide these columns' && /^V_NAME, V_AMOUNT, V_LINK\. /.test(R.info.del.tip) && K.shownNames().join() === 'V_ID,V_DATE,V_STATUS' && !!ub && !!nx && nx === K.cellOf(tr, 'V_STATUS');
      if (ub) { ub.click(); } await sleep(400);
      // ...Esc keeps them, and the selection
      await K.drag('V_NAME', 'V_AMOUNT'); K.focusActive(); K.key('Delete'); await sleep(80); K.key('Escape'); await sleep(80);
      R.chk.mcDelEsc = !menu() && CS.count() === 2 * nPage && K.shownIds().join() === order0;

      // a viewer the report keeps from arranging its columns: the copies, no hiding; the editor's marker while it is kept from them
      window.penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
      rclick(fth('V_NAME')); var ar = acts();
      R.chk.mcRestricted = ar.indexOf('selCopyCols') >= 0 && ar.indexOf('selHideCols') < 0 && ar.indexOf('selOnlyCols') < 0;
      window.penumbra_vars.isAdmin = admin0; window._penumbraHideColumns = false; closeMenu();
      var cb = document.getElementById('viewOptionColumns'), made = !cb;
      if (made) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'viewOptionColumns'; cb.style.display = 'none'; document.body.appendChild(cb); }
      var was = cb.checked; cb.checked = false;
      rclick(fth('V_NAME'));
      R.chk.mcMarker = ['selHideCols', 'selOnlyCols'].every(function (x) { var it = item(x); return !!it && it.classList.contains('pnb-user-hidden') && /\(hidden from viewers\)$/.test(it.getAttribute('aria-label') || ''); }) && !item('selCopyCols').classList.contains('pnb-user-hidden');
      cb.checked = was; if (made) { cb.remove(); } closeMenu();
      // a snapshot comparison arranges nothing
      document.body.classList.add('snapshot-comparison-active');
      rclick(fth('V_NAME')); var ac = acts(); closeMenu();
      document.body.classList.remove('snapshot-comparison-active');
      R.chk.mcCompare = ac.indexOf('selCopyCols') >= 0 && ac.indexOf('selHideCols') < 0;
      // straight calls: nothing to ask about
      R.chk.mcGuards = [CM.offerHide({ T: K.RT, col: null, cols: [K.id('V_ID'), 'NO_SUCH'], at: CS.active() }), CM.offerHide({ T: K.RT, cols: [], at: CS.active() }), CM.offerHide({ T: K.RT, cols: ['#', K.id('V_ID')], at: CS.active() })].every(function (x) { return x === false; }) && !menu();

      // the status bar: two columns of text carry no Filter to selection button (their values are only this page's), one does,
      // and so does a block over the two. Five rows kept, so there are few enough values to filter to
      var five = K.trs().slice(5); five.forEach(function (tr) { tr.style.display = 'none'; }); await sleep(60);
      function btn() { return !!document.querySelector('#pnbCellSelReadout .pnb-csel-fltbtn'); }
      await K.drag('V_ID', 'V_NAME'); await sleep(120);
      var t2 = document.querySelector('#pnbCellSelReadout'), two = btn(), n2 = CS.count(), twoTxt = t2 ? t2.textContent : '';
      CS.select([{ a: K.cell(0, 'V_ID'), b: K.cell(3, 'V_NAME') }]); await sleep(120); var blk = btn();
      CS.clear(); await K.drag('V_STATUS', 'V_LINK', 'V_STATUS'); await sleep(120);
      var one = btn();
      R.info.btn = { two: two, n2: n2, blk: blk, one: one, txt: twoTxt.slice(0, 80) };
      R.chk.mcNoButton = !two && n2 === 10 && blk && one && /Count/.test(twoTxt);
      CS.clear(); five.forEach(function (tr) { tr.style.display = ''; }); await sleep(60);
      // the keyboard's menu key on a heading of theirs; Esc gives the heading the focus back, the selection kept
      await K.drag('V_NAME', 'V_AMOUNT');
      var th = fth('V_AMOUNT'); th.setAttribute('tabindex', '0'); th.focus();
      rclick(th, true); await sleep(60);
      var mk = !!menu() && menu().classList.contains('pnb-hm-sel') && menu().contains(document.activeElement);
      K.key('Escape'); await sleep(80);
      R.info.kbd = { open: mk, focus: document.activeElement && (document.activeElement.getAttribute('data-colname') || document.activeElement.tagName), n: CS.count() };
      R.chk.mcKbd = mk && !menu() && document.activeElement === th && CS.count() === 2 * nPage;
      closeMenu(); CS.clear();
    },
    // ...in a grouped view: a group's columns hidden in every group, the menu's counts, two groups at once, the copy of one group
    mselgrp: async function () {
      var K = await hsKit(), CS = K.CS, order0 = K.shownIds().join();
      var okG = await oneClick('V_STATUS', 3);
      $('#expandAllGroups').trigger('click'); await sleep(400);
      var tabs = Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table'));
      function h(t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }
      var t0 = tabs[0], n0 = t0.tBodies[0].rows.length, w0 = t0.closest('.group-wrapper'), path = w0.getAttribute('data-group-path') || w0.getAttribute('data-group-key');
      var n = await K.drag(h(t0, 'V_NAME'), h(t0, 'V_AMOUNT'));
      rclick(h(t0, 'V_AMOUNT'));
      R.info.g = { ok: okG, tabs: tabs.length, rows: n0, n: n, title: K.title(), stats: K.stats(), acts: acts().slice(-11) };
      R.chk.mgOpens = okG && n > 0 && !!menu() && menu().classList.contains('pnb-hm-sel') && K.title() === '2 columns selected' && acts().slice(-11).join() === 'selCopyCols,selCopy,selWidth,selSwapCols,selHideCols,selOnlyCols,selRow,selColumn,selTable,selClear,selOther';
      var g1 = await K.copied(function () { return K.run('selCopyCols'); });
      R.info.gc = { lines: g1.text.split('\r\n').length, toast: lastToast() };
      R.chk.mgCopy = g1.text.split('\r\n').length === n0 + 1 && lastToast() === 'Copied 2 columns with their headings: all ' + n0 + ' rows of this group';
      // a column's own Copy > This entire column: that group's
      rclick(h(tabs[1], 'V_ID')); sub('copyMenu'); await sleep(80);
      var g2 = await K.copied(function () { return K.run('copyColumn'); });
      R.chk.mgEntire = g2.text.split('\r\n').length === tabs[1].tBodies[0].rows.length + 1 && g2.text.indexOf('V_ID\r\n') === 0;
      closeMenu();
      // two groups' columns at once: hidden once each
      await K.drag(h(t0, 'V_NAME'), h(t0, 'V_AMOUNT')); await K.ctrl(h(tabs[1], 'V_NAME')); await K.ctrl(h(tabs[1], 'V_DATE'));
      rclick(h(t0, 'V_NAME'));
      var tt = K.title(); await K.run('selHideCols'); await sleep(700);
      var ub = undoBtn(/Hid V_NAME, V_AMOUNT and V_DATE\./), ac = CS.active(), aw = ac && ac.closest('.group-wrapper');
      R.info.hide = { title: tt, shown: K.shownNames(), toast: lastToast(), path: aw && (aw.getAttribute('data-group-path') || aw.getAttribute('data-group-key')), want: path, col: ac && ac.getAttribute('data-column') };
      R.chk.mgHide = tt === '3 columns selected in 2 groups' && K.shownNames().indexOf('V_NAME') < 0 && K.shownNames().indexOf('V_AMOUNT') < 0 && K.shownNames().indexOf('V_DATE') < 0 && K.shownNames().indexOf('V_ID') >= 0 && !!ub && !!ac;
      if (ub) { ub.click(); } await sleep(900);
      R.chk.mgUndo = !!ub && K.shownIds().join() === order0;
      CS.clear(); closeMenu();
      await flat();
    },
    // (2026-12-17, selswap; the user: "'swap columns' should be an option when its just 2 columns selected, auto-width options should
    // work for multi column select as well") Swap these columns: two columns, next to each other or not, trade places; they stay
    // selected, the active cell with them; the notice's Undo, or the same item again, puts them back
    mselswap: async function () {
      var K = await hsKit(), CS = K.CS, order0 = K.shownIds().join(), names0 = K.shownNames().join(), admin0 = window.penumbra_vars.isAdmin, nPage = K.trs().length;
      function picked() { var w = CS.columns(); return w ? w.lists.map(function (s) { return s.cols.map(function (c) { return c.name; }).join(); }).join('|') : ''; }
      function lit() { return Array.prototype.map.call(document.querySelectorAll('#tableHeader th.pnb-csel-th'), function (h) { return h.getAttribute('data-colname'); }).join(); }
      function swapped(a, b) { return names0.split(',').map(function (n) { return n === a ? b : n === b ? a : n; }).join(); }
      // two that are not neighbours, picked with Ctrl: what the item says and where it is
      await K.ctrl('V_AMOUNT'); await K.ctrl('V_ID');
      var act0 = CS.active(), tr0 = act0.parentNode, txt0 = act0.textContent, pk0 = picked();
      rclick(fth('V_AMOUNT'));
      var a0 = acts(), it = item('selSwapCols');
      R.info.item = { acts: a0.slice(-11), lab: K.lab(it), tip: K.tip(it), picked: pk0 };
      var grp = Array.prototype.map.call(menu().querySelectorAll('.pnb-hm-item, .pnb-hm-sep'), function (e) { return e.getAttribute('data-act') || '-'; }).join();
      R.info.item.groups = grp;
      R.chk.swGroup = grp.indexOf('selCopy,-,selWidth,selSwapCols,selHideCols,selOnlyCols,-,selRow,') > 0;
      R.chk.swItem = pk0 === 'V_ID,V_AMOUNT' && a0.indexOf('selSwapCols') === a0.indexOf('selHideCols') - 1 && a0.indexOf('selSwapCols') === a0.indexOf('selWidth') + 1 && K.lab(it) === 'Swap these columns' && K.tip(it) === 'V_ID and V_AMOUNT trade places. A notice offers Undo' && it.getAttribute('aria-disabled') !== 'true';
      await K.run('selSwapCols');
      var ub = undoBtn(/Swapped V_ID and V_AMOUNT\./);
      R.info.swap = { shown: K.shownNames(), picked: picked(), lit: lit(), toast: lastToast(), active: CS.active() && CS.active().getAttribute('data-column'), n: CS.count() };
      R.chk.swSwaps = K.shownNames().join() === swapped('V_ID', 'V_AMOUNT') && !!ub && !!K.cell(2, 'V_ID') && K.cell(2, 'V_ID').cellIndex > K.cell(2, 'V_AMOUNT').cellIndex;
      // ...still selected, each where it went; the active cell the same one, with the focus
      await sleep(400);
      R.chk.swKeeps = picked() === 'V_AMOUNT,V_ID' && lit() === 'V_AMOUNT,V_ID' && CS.count() === 2 * nPage;
      R.chk.swActive = CS.active() === act0 && act0.parentNode === tr0 && act0.textContent === txt0 && document.activeElement === act0;
      // ...a copy has them in their new order
      var g = await K.copied(function () { rclick(fth('V_ID')); return K.run('selCopyCols'); });
      R.chk.swCopy = g.text.split('\r\n')[0] === 'V_AMOUNT\tV_ID' && g.text.split('\r\n').length === window.__rowsFixture.length + 1;
      // the same item again: back. This time the active cell is one of those moved along their rows, which takes the focus off it
      rclick(fth('V_AMOUNT')); await K.run('selSwapCols'); await sleep(300);
      R.chk.swAgain = R.chk.swSwaps && K.shownIds().join() === order0 && picked() === 'V_ID,V_AMOUNT' && CS.count() === 2 * nPage && CS.active() === act0 && document.activeElement === act0;
      // neighbours, picked by a drag, from a cell of theirs; Undo
      await K.drag('V_NAME', 'V_AMOUNT'); rclick(K.cell(3, 'V_NAME')); await K.run('selSwapCols'); await sleep(300);
      ub = undoBtn(/Swapped V_NAME and V_AMOUNT\./);
      var mid = K.shownNames().join() === swapped('V_NAME', 'V_AMOUNT') && picked() === 'V_AMOUNT,V_NAME';
      if (ub) { ub.click(); } await sleep(400);
      R.info.undo = { mid: mid, shown: K.shownNames(), n: CS.count() };
      R.chk.swUndo = mid && !!ub && K.shownIds().join() === order0 && !document.querySelector('th.pnb-csel-th') === !CS.count();
      // the keyboard: two columns by Ctrl+Space and Shift+Right, the menu key, the item; the focus stays in the table
      CS.clear(); CS.activate(K.cell(1, 'V_NAME')); K.key(' ', { ctrlKey: true, code: 'Space' }); K.key('ArrowRight', { shiftKey: true }); await sleep(80);
      var pkK = picked(), actK = CS.active();
      rclick(actK, true); await sleep(60);
      var itK = item('selSwapCols'); if (itK) { itK.focus(); K.key('Enter'); } await sleep(700);
      R.info.keys = { picked: pkK, after: picked(), shown: K.shownNames(), focus: document.activeElement && document.activeElement.tagName };
      R.chk.swKeys = pkK === 'V_NAME,V_AMOUNT' && K.shownNames().join() === swapped('V_NAME', 'V_AMOUNT') && picked() === 'V_AMOUNT,V_NAME' && CS.active() === actK && document.activeElement === actK;
      ub = undoBtn(/Swapped V_NAME and V_AMOUNT\./); if (ub) { ub.click(); } await sleep(400);
      // one column, or three: not offered; a block of cells over two: neither
      CS.clear(); await K.drag('V_NAME', 'V_AMOUNT', 'V_NAME'); rclick(K.cell(2, 'V_NAME')); var one = !!item('selHideCols') && !item('selSwapCols'); closeMenu();
      await K.drag('V_NAME', 'V_DATE'); rclick(fth('V_NAME')); var three = !!item('selHideCols') && !item('selSwapCols'); closeMenu();
      CS.select([{ a: K.cell(0, 'V_NAME'), b: K.cell(3, 'V_AMOUNT') }]); rclick(K.cell(1, 'V_NAME')); var blk = !!item('selCopy') && !item('selSwapCols') && !item('selWidth'); closeMenu();
      R.info.two = { one: one, three: three, blk: blk };
      R.chk.swTwoOnly = one && three && blk;
      // a viewer the report keeps from arranging its columns: no swap, the widths as on each column's own menu; a comparison: no swap;
      // an editor sees the marker
      await K.drag('V_NAME', 'V_AMOUNT');
      window.penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
      rclick(fth('V_NAME')); var ar = acts(); closeMenu();
      window.penumbra_vars.isAdmin = admin0; window._penumbraHideColumns = false;
      document.body.classList.add('snapshot-comparison-active'); rclick(fth('V_NAME')); var ac = acts(); closeMenu(); document.body.classList.remove('snapshot-comparison-active');
      R.info.restr = { viewer: ar, cmp: ac };
      R.chk.swRestricted = ar.indexOf('selCopyCols') >= 0 && ar.indexOf('selSwapCols') < 0 && ar.indexOf('selHideCols') < 0 && ar.indexOf('selWidth') >= 0 && ac.indexOf('selCopyCols') >= 0 && ac.indexOf('selSwapCols') < 0;
      var cb = document.getElementById('viewOptionColumns'), made = !cb;
      if (made) { cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'viewOptionColumns'; cb.style.display = 'none'; document.body.appendChild(cb); }
      var was = cb.checked; cb.checked = false; rclick(fth('V_NAME')); it = item('selSwapCols');
      R.chk.swMarker = !!it && it.classList.contains('pnb-user-hidden') && /\(hidden from viewers\)$/.test(it.getAttribute('aria-label') || '');
      cb.checked = was; if (made) { cb.remove(); } closeMenu(); CS.clear();
    },
    // ...Column widths of several: their own first item and reset, one notice and one Undo; a double-click on an edge of one of them
    mselwid: async function () {
      var K = await hsKit(), CS = K.CS, P = window.Penumbra, H = P.colWidthsHost, W = P.colWidths, nPage = K.trs().length, names = ['V_NAME', 'V_AMOUNT', 'V_DATE'];
      function mine() { var u = H.state().user, o = {}; Object.keys(u).forEach(function (k) { o[k] = u[k]; }); return o; }
      function undoW() { var b = document.querySelectorAll('.zz-toast .pnb-colw-undo'); if (b.length) { b[b.length - 1].click(); } return b.length > 0; }
      function lab(a) { return K.lab(item(a)); }
      function grey(a) { return !!item(a) && item(a).getAttribute('aria-disabled') === 'true'; }
      function edge(name) { var h = fth(name), q = h.getBoundingClientRect(); return { h: h, x: q.right - 3, y: q.top + q.height / 2 }; }
      function ptr(type, el, e, o) { return el.dispatchEvent(new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX: e.x, clientY: e.y }, o || {}))); }
      async function dbl(name, o) { for (var i = 0; i < 2; i++) { var e = edge(name); ptr('pointerdown', e.h, e, o); var s = document.querySelector('.pnb-colw-shield'); ptr('pointerup', s || e.h, e, o); await sleep(40); } await sleep(300); }
      // what each would be alone
      var alone = {};
      for (var i = 0; i < names.length; i++) { W.fit(fth(names[i])); alone[names[i]] = mine()[names[i]]; undoW(); await sleep(60); }
      var clean = Object.keys(mine()).length === 0;
      // all three, too narrow or too wide: the list, its words, its greyed reset before anything is sized
      await K.drag('V_NAME', 'V_DATE'); rclick(fth('V_AMOUNT'));
      sub('selWidth'); var ls = subActs();
      R.info.list = { acts: ls, labs: ls.map(lab), tips: [K.tip(item('fit')), K.tip(item('resetWidth'))], alone: alone, clean: clean };
      R.chk.wiList = K.lab(item('selWidth')) === 'Column widths' && ls.join() === 'fit,fitAll,fitPage,resetWidth,resetWidths' && lab('fit') === 'Fit these column widths to contents' && lab('resetWidth') === "Reset these columns' widths" && lab('fitAll') === 'Fit all column widths to contents' &&
        /a double-click on the edge of any of them does the same/.test(K.tip(item('fit'))) && clean && grey('resetWidth') && /None of them has a width of yours/.test(K.tip(item('resetWidth'))) && grey('resetWidths');
      closeMenu();
      H.setUser('V_NAME', 60); H.setUser('V_AMOUNT', 333); H.setUser('V_STATUS', 222); W.apply(); await sleep(150);
      rclick(fth('V_AMOUNT')); sub('selWidth'); await K.run('fit');
      var m1 = mine();
      R.info.fit = { mine: m1, toast: lastToast(), n: CS.count(), drawn: names.map(function (n) { return Math.round(fth(n).getBoundingClientRect().width); }) };
      R.chk.wiFit = names.every(function (n) { return m1[n] > 0 && m1[n] === alone[n]; }) && m1.V_STATUS === 222 && Object.keys(m1).length === 4 && /3 column widths fitted to content/.test(lastToast()) && /pnb-colw-undo/.test(lastToast()) &&
        Math.abs(fth('V_AMOUNT').getBoundingClientRect().width - m1.V_AMOUNT) <= 2;
      R.chk.wiKeeps = R.chk.wiFit && CS.count() === 3 * nPage && !!document.querySelector('#tableHeader th.pnb-csel-th');
      var had = undoW(); await sleep(200); var m2 = mine();
      R.chk.wiUndo = R.chk.wiFit && had && m2.V_NAME === 60 && m2.V_AMOUNT === 333 && m2.V_STATUS === 222 && !('V_DATE' in m2);
      // the reset: those of them with a width of the viewer's, with Undo; one alone by its name
      rclick(fth('V_AMOUNT')); sub('selWidth'); var on = !grey('resetWidth'); await K.run('resetWidth');
      var m3 = mine(), t3 = lastToast(); had = undoW(); await sleep(200); var m4 = mine();
      R.info.reset = { mine: m3, toast: t3, back: m4 };
      R.chk.wiReset = on && Object.keys(m3).join() === 'V_STATUS' && /2 column widths reset/.test(t3) && had && m4.V_NAME === 60 && m4.V_AMOUNT === 333;
      H.setUser('V_NAME', null); W.apply(); rclick(fth('V_AMOUNT')); sub('selWidth'); await K.run('resetWidth');
      R.info.resetOne = { toast: lastToast(), mine: mine() };
      R.chk.wiResetOne = /V_AMOUNT width reset/.test(lastToast().replace(/<[^>]*>/g, '')) && Object.keys(mine()).join() === 'V_STATUS';
      // run with the mouse, whose press on a heading takes the focus off the active cell: the cell has it again, the arrow keys go on
      H.setUser('V_AMOUNT', 333); W.apply(); rclick(fth('V_AMOUNT')); if (document.activeElement) { document.activeElement.blur(); }
      var fo0 = document.activeElement === document.body; sub('selWidth'); await K.run('fit');
      R.info.focus = { off: fo0, el: document.activeElement && document.activeElement.tagName, n: CS.count() };
      R.chk.wiFocus = fo0 && !!CS.active() && document.activeElement === CS.active() && CS.count() === 3 * nPage;
      undoW(); await sleep(200);
      // a double-click on the edge of one of them: all three; Shift with it: every column; the edge of another: that one
      H.setUser('V_AMOUNT', 333); W.apply(); await sleep(700);
      await dbl('V_AMOUNT'); var m5 = mine(), t5 = lastToast(), n5 = CS.count(); undoW(); await sleep(700);
      R.info.dbl = { mine: m5, toast: t5, n: n5 };
      R.chk.wiEdge = names.every(function (n) { return m5[n] === alone[n]; }) && /3 column widths fitted to content/.test(t5) && n5 === 3 * nPage;
      await dbl('V_STATUS'); var m6 = mine(), t6 = lastToast(); undoW(); await sleep(700);
      R.chk.wiEdgeOther = m6.V_STATUS !== 222 && !('V_NAME' in m6) && m6.V_AMOUNT === 333 && /V_STATUS fitted to its content/.test(t6.replace(/<[^>]*>/g, '')) && CS.count() === 3 * nPage;
      await dbl('V_NAME', { shiftKey: true }); var t7 = lastToast(), m7 = mine(); undoW(); await sleep(700);
      R.info.edge = { other: t6, all: t7, n: Object.keys(m7).length, shown: K.shownNames().length };
      R.chk.wiEdgeAll = Object.keys(m7).length === K.shownNames().length && new RegExp('(^|\\D)' + K.shownNames().length + ' column widths fitted').test(t7);
      // every width, and the page, from the same list
      rclick(fth('V_NAME')); sub('selWidth'); await K.run('fitPage'); var mp = mine(), tp = lastToast(); undoW(); await sleep(150);
      rclick(fth('V_NAME')); sub('selWidth'); await K.run('resetWidths'); var mr = mine(); undoW(); await sleep(150);
      R.info.all = { page: Object.keys(mp).length, toast: tp, reset: mr };
      R.chk.wiAll = Object.keys(mp).length === K.shownNames().length && /fitted to the page/.test(tp) && Object.keys(mr).length === 0;
      // one column selected, from a cell of it: its own list
      await K.drag('V_AMOUNT', 'V_NAME', 'V_AMOUNT'); rclick(K.cell(2, 'V_AMOUNT')); sub('selWidth');
      var l1 = [lab('fit'), lab('resetWidth')]; await K.run('fit');
      R.info.one = { labs: l1, toast: lastToast() };
      R.chk.wiOne = l1[0] === 'Fit this column width to contents' && l1[1] === "Reset this column's width" && /V_AMOUNT fitted to its content/.test(lastToast().replace(/<[^>]*>/g, '')) && mine().V_AMOUNT === alone.V_AMOUNT;
      // no widths module on the page (&colwidths=off): the item is not there, the rest is
      var W0 = P.colWidths; P.colWidths = undefined; rclick(K.cell(2, 'V_AMOUNT')); var ao = acts(); closeMenu(); P.colWidths = W0;
      R.chk.wiOff = ao.indexOf('selHideCols') >= 0 && ao.indexOf('selWidth') < 0;
      H.clearUser(); W.apply(); CS.clear();
    },
    // ...in a grouped view: the layout of every group, drawn again; the columns selected where they were, in their groups
    ggswap: async function () {
      var K = await hsKit(), CS = K.CS, order0 = K.shownIds().join(), names0 = K.shownNames().join();
      var okG = await oneClick('V_STATUS', 3);
      $('#expandAllGroups').trigger('click'); await sleep(400);
      function tabs() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table')); }
      function h(t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }
      function path(t) { var w = t.closest('.group-wrapper'); return w.getAttribute('data-group-path') || w.getAttribute('data-group-key'); }
      function picked() { var w = CS.columns(); return w ? w.lists.map(function (s) { return path(s.T) + ':' + s.cols.map(function (c) { return c.name; }).join(); }).join('|') : ''; }
      function swapped(a, b) { return names0.split(',').map(function (n) { return n === a ? b : n === b ? a : n; }).join(); }
      var t1 = tabs()[1], p1 = path(t1), rows = t1.tBodies[0].rows.length;
      var n = await K.drag(h(t1, 'V_ID'), h(t1, 'V_NAME')), act = CS.active(), ri = act.parentNode.getAttribute('data-row-index'), txt = act.textContent, y0 = act.getBoundingClientRect().top;
      rclick(h(t1, 'V_NAME')); var has = !!item('selSwapCols'); await K.run('selSwapCols'); await sleep(900);
      var ac = CS.active(), ub = undoBtn(/Swapped V_ID and V_NAME\./);
      R.info.one = { ok: okG, n: n, rows: rows, path: p1, picked: picked(), shown: K.shownNames(), active: ac && [ac.getAttribute('data-column'), ac.parentNode.getAttribute('data-row-index')], was: ri, count: CS.count(), dy: ac ? Math.round(ac.getBoundingClientRect().top - y0) : null, focus: document.activeElement === ac };
      R.chk.gsSwap = okG && has && n === 2 * rows && K.shownNames().join() === swapped('V_ID', 'V_NAME') && !!ub && tabs().every(function (t) { return h(t, 'V_NAME').cellIndex < h(t, 'V_ID').cellIndex; });
      R.chk.gsKeeps = picked() === p1 + ':V_NAME,V_ID' && CS.count() === n;
      R.chk.gsActive = !!ac && ac.isConnected && ac.getAttribute('data-column') === K.id('V_ID') && ac.parentNode.getAttribute('data-row-index') === ri && ac.textContent === txt && path(ac.closest('table')) === p1 && document.activeElement === ac && Math.abs(ac.getBoundingClientRect().top - y0) <= 2;
      if (ub) { ub.click(); } await sleep(900);
      R.chk.gsUndo = !!ub && K.shownIds().join() === order0;
      // one column of each of two groups: the layout is one for all of them
      CS.clear(); var t = tabs(); await K.ctrl(h(t[0], 'V_AMOUNT')); await K.ctrl(h(t[1], 'V_DATE'));
      rclick(h(t[0], 'V_AMOUNT')); var tt = K.title(), it2 = !!item('selSwapCols'); await K.run('selSwapCols'); await sleep(900);
      R.info.two = { title: tt, item: it2, picked: picked(), shown: K.shownNames() };
      t = tabs();
      R.chk.gsTwo = tt === '2 columns selected in 2 groups' && it2 && K.shownNames().join() === swapped('V_AMOUNT', 'V_DATE') && picked() === path(t[0]) + ':V_AMOUNT|' + path(t[1]) + ':V_DATE';
      ub = undoBtn(/Swapped V_AMOUNT and V_DATE\./); if (ub) { ub.click(); } await sleep(900);
      // the same column in two groups is one column: no swap
      CS.clear(); t = tabs(); await K.ctrl(h(t[0], 'V_NAME')); await K.ctrl(h(t[1], 'V_NAME')); rclick(h(t[0], 'V_NAME'));
      R.chk.gsSame = !!item('selHideCols') && !item('selSwapCols') && K.shownIds().join() === order0;
      closeMenu(); CS.clear();
    },
    // ...in the List layout: the group open stays open, its columns selected where they went; a table wider than its box keeps its place
    gglswap: async function () {
      var K = await hsKit(), CS = K.CS, order0 = K.shownIds().join(), names0 = K.shownNames().join();
      var okG = await oneClick('V_STATUS', 3);
      var bands = document.querySelectorAll('#groupedResultsContainer .group-wrapper > .group-header');
      await choose(bands[1], 'gList'); await sleep(700);
      function tb() { return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-content > table'), function (t) { return t.getClientRects().length > 0; }); }
      function h(k) { return tb()[0].tHead.querySelector('th[data-colname="' + k + '"]'); }
      function open() { return tb()[0].closest('.group-wrapper').getAttribute('data-group-path') || tb()[0].closest('.group-wrapper').getAttribute('data-group-key'); }
      function picked() { var w = CS.columns(); return w ? w.lists.map(function (s) { return s.cols.map(function (c) { return c.name; }).join(); }).join('|') : ''; }
      function swapped(a, b) { return names0.split(',').map(function (n) { return n === a ? b : n === b ? a : n; }).join(); }
      var P = window.Penumbra, H = P.colWidthsHost, sane = okG && L() === 'list' && tb().length === 1, g0 = open();
      ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS'].forEach(function (n) { H.setUser(n, 460); }); P.colWidths.apply(); await sleep(400);
      var box = tb()[0].parentNode; while (box && box !== document.body && !(box.scrollWidth > box.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(box).overflowX))) { box = box.parentNode; }
      if (box && box !== document.body) { box.scrollLeft = 500; } await sleep(200);
      var x0 = box ? box.scrollLeft : null, n = await K.drag(h('V_AMOUNT'), h('V_NAME')), act = CS.active(), ri = act.parentNode.getAttribute('data-row-index'), txt = act.textContent;
      rclick(h('V_AMOUNT')); await K.run('selSwapCols'); await sleep(900);
      var ac = CS.active(), bx = tb()[0] ? tb()[0].parentNode : null; while (bx && bx !== document.body && !(bx.scrollWidth > bx.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(bx).overflowX))) { bx = bx.parentNode; }
      R.info.list = { sane: sane, n: n, open: [g0, open()], picked: picked(), shown: K.shownNames(), x: [x0, bx ? bx.scrollLeft : null], count: CS.count(), active: ac && [ac.getAttribute('data-column'), ac.parentNode.getAttribute('data-row-index')], was: ri, focus: document.activeElement === ac };
      R.chk.saneList = sane && x0 > 300;
      R.chk.glwSwap = K.shownNames().join() === swapped('V_NAME', 'V_AMOUNT') && tb().length === 1 && open() === g0 && h('V_AMOUNT').cellIndex < h('V_NAME').cellIndex;
      R.chk.glwKeeps = picked() === 'V_AMOUNT,V_NAME' && CS.count() === n && !!ac && ac.parentNode.getAttribute('data-row-index') === ri && ac.textContent === txt && document.activeElement === ac;
      R.chk.glwPlace = !!bx && Math.abs(bx.scrollLeft - x0) <= 2;
      var ub = undoBtn(/Swapped V_NAME and V_AMOUNT\./); if (ub) { ub.click(); } await sleep(900);
      R.chk.glwUndo = !!ub && K.shownIds().join() === order0 && open() === g0;
      H.clearUser(); P.colWidths.apply(); CS.clear();
    },
    // ...their widths: one width a column for every group, whatever groups it is selected in
    ggselwid: async function () {
      var K = await hsKit(), CS = K.CS, P = window.Penumbra, H = P.colWidthsHost, W = P.colWidths;
      var okG = await oneClick('V_STATUS', 3);
      $('#expandAllGroups').trigger('click'); await sleep(400);
      function h(t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }
      var t = Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table'));
      function mine() { var u = H.state().user, o = {}; Object.keys(u).forEach(function (k) { o[k] = u[k]; }); return o; }
      function undoW() { var b = document.querySelectorAll('.zz-toast .pnb-colw-undo'); if (b.length) { b[b.length - 1].click(); } }
      W.fit(h(t[0], 'V_NAME')); var aN = mine().V_NAME; undoW(); W.fit(h(t[0], 'V_DATE')); var aD = mine().V_DATE; undoW(); await sleep(100);
      await K.ctrl(h(t[0], 'V_NAME')); await K.ctrl(h(t[1], 'V_NAME')); await K.ctrl(h(t[1], 'V_DATE'));
      rclick(h(t[1], 'V_DATE')); var tt = K.title(); sub('selWidth'); var la = K.lab(item('fit')); await K.run('fit');
      var m = mine();
      R.info.g = { ok: okG, title: tt, lab: la, mine: m, alone: [aN, aD], toast: lastToast(), n: CS.count() };
      R.chk.gwFit = okG && tt === '2 columns selected in 2 groups' && la === 'Fit these column widths to contents' && aN > 0 && m.V_NAME === aN && m.V_DATE === aD && Object.keys(m).length === 2 && /2 column widths fitted to content/.test(lastToast()) && CS.count() > 0;
      undoW(); await sleep(150);
      R.chk.gwUndo = R.chk.gwFit && Object.keys(mine()).length === 0;
      // the same column in two groups: this column's own words
      CS.clear(); await K.ctrl(h(t[0], 'V_NAME')); await K.ctrl(h(t[1], 'V_NAME')); rclick(h(t[0], 'V_NAME')); sub('selWidth');
      R.chk.gwSame = K.lab(item('fit')) === 'Fit this column width to contents'; closeMenu(); CS.clear();
    },
    // (2026-12-16, hssweep) the selection's menu opened on a heading with the mouse (whose press put the focus there) and closed with
    // Esc: the focus goes to the active cell, so the next Esc clears the selection; a quiet start for the one after it
    mselfix: async function () {
      var K = await hsKit(), CS = K.CS, nPage = K.trs().length;
      await K.drag('V_NAME', 'V_AMOUNT');
      var th = fth('V_AMOUNT'); th.setAttribute('tabindex', '0'); th.focus();
      rclick(th); await sleep(60);
      var was = !!menu() && menu().classList.contains('pnb-hm-sel');
      K.key('Escape'); await sleep(80);
      R.info.esc = { open: was, focus: document.activeElement && (document.activeElement.getAttribute('data-colname') || document.activeElement.tagName + ' ' + document.activeElement.getAttribute('data-column')), n: CS.count() };
      R.chk.mxEscCell = was && !menu() && !!CS.active() && document.activeElement === CS.active() && CS.count() === 2 * nPage;
      K.key('Escape'); await sleep(60);
      R.chk.mxEscClears = CS.count() === 0 && !document.querySelector('th.pnb-csel-th');
      // a column's own copy names what it runs for Quick actions too (this group's here, every group's there: runAll)
      closeMenu(); CS.clear();
      var it = window.Penumbra.colMenu.items(fth('V_NAME'), null).filter(function (x) { return x && x.bundle; })[0], cc = it ? it.items().filter(function (x) { return x && x.act === 'copyColumn'; })[0] : null;
      var one = cc ? await K.copied(async function () { cc.run(); await sleep(60); }) : { text: '' }, all = cc && cc.runAll ? await K.copied(async function () { cc.runAll(); await sleep(60); }) : { text: 'x' };
      R.info.all = { act: cc && cc.act, lines: [one.text.split('\r\n').length, all.text.split('\r\n').length] };
      R.chk.mxRunAll = !!cc && one.text === all.text && one.text.split('\r\n').length === window.__rowsFixture.length + 1;
    },
    // (2026-12-16, hssweep, round two) one whole column selected: a cell's Copy list keeps its value (This entire column is the
    // column's copy there); a nested table's cell lists the columns selected; a column the report leaves out of copies (Notes)
    mselone: async function () {
      var K = await hsKit(), CS = K.CS, P = window.Penumbra, nAll = window.__rowsFixture.length;
      function txtOf(td) { return td.textContent.trim(); }
      await K.ctrl('V_STATUS'); rclick(K.cell(2, 'V_STATUS')); await K.run('selOther'); sub('copyMenu'); await sleep(80);
      var l1 = subActs(), v1 = K.lab(item('cellCopy'));
      closeMenu();
      await K.drag('V_NAME', 'V_AMOUNT'); rclick(K.cell(2, 'V_NAME')); await K.run('selOther'); sub('copyMenu'); await sleep(80);
      var l2 = subActs(); closeMenu();
      R.info.value = { one: l1, lab: v1, two: l2 };
      R.chk.moValue = l1[0] === 'cellCopy' && v1 === txtOf(K.cell(2, 'V_STATUS')) && l1.indexOf('selCopyCols') < 0 && l1.indexOf('copyColumn') > 0 && l2[0] === 'selCopyCols' && l2[1] === 'cellCopy';
      // Notes: no copy of its own on its heading or a cell; with others, the columns' copy without it; alone greyed, with the reason
      var was = P.journalNotesSkip, nid = K.id('V_NAME');
      P.journalNotesSkip = function (x) { return (x && x.getAttribute ? x.getAttribute('data-column') : String(x)) === nid; };
      CS.clear(); rclick(fth('V_NAME')); sub('copyMenu'); await sleep(80); var n1 = acts().concat(subActs()); closeMenu();
      rclick(K.cell(1, 'V_NAME')); sub('copyMenu'); await sleep(80); var n2 = subActs(); closeMenu();
      rclick(fth('V_AMOUNT')); sub('copyMenu'); await sleep(80); var n3 = subActs(); closeMenu();
      R.info.notes = { head: n1.filter(function (x) { return /copy/i.test(x); }), cell: n2 };
      R.chk.moNotesOwn = n1.indexOf('copyColumn') < 0 && n1.indexOf('copyName') >= 0 && n2.indexOf('copyColumn') < 0 && n2.indexOf('cellCopy') >= 0 && n3.indexOf('copyColumn') >= 0;
      await K.drag('V_NAME', 'V_AMOUNT'); rclick(fth('V_NAME'));
      var sw1 = K.stats(), a = item('selCopyCols'), t1 = K.tip(a), on1 = a.getAttribute('aria-disabled') !== 'true', g = await K.copied(function () { return K.run('selCopyCols'); });
      closeMenu(); CS.clear(); await K.ctrl('V_NAME'); rclick(K.cell(1, 'V_NAME'));
      var sw2 = K.stats(), b = item('selCopyCols'), t2 = b.getAttribute('title') || '', on2 = b.getAttribute('aria-disabled') !== 'true';
      closeMenu();
      R.info.notes2 = { tip: t1, why: t2, head: g.text.split('\r\n')[0], lines: g.text.split('\r\n').length };
      R.chk.moNotesSel = on1 && /\. This report leaves the Notes column out of copies$/.test(t1) && g.text.split('\r\n')[0] === 'V_AMOUNT' && g.text.split('\r\n').length === nAll + 1 && !on2 && t2 === 'This report leaves the Notes column out of copies';
      R.info.notesSay = [sw1, sw2];
      R.chk.moNotesSay = sw1 === 'The figures cover the rows on screen; a copy takes all ' + nAll + ' rows' && sw2 === 'The figures cover the rows on screen';
      P.journalNotesSkip = was;
      await K.drag('V_NAME', 'V_AMOUNT'); rclick(fth('V_NAME')); R.chk.moNoNotes = !/Notes/.test(K.tip(item('selCopyCols'))); closeMenu();
      // a nested table's cell
      var l = JSON.parse(JSON.stringify(A().layout())); l.cols.forEach(function (c) { if (c.colName === 'H_JSON') { c.visible = true; } }); A().applyLayout(l); await sleep(500);
      CS.clear(); await K.ctrl('V_ID'); await K.ctrl('H_JSON');
      var nt = K.cell(1, 'H_JSON'); rclick(nt); await K.run('selOther'); sub('copyMenu'); await sleep(80);
      var nl = subActs(), g2 = await K.copied(function () { return K.run('selCopyCols'); });
      closeMenu(); CS.clear(); rclick(K.cell(1, 'H_JSON')); sub('copyMenu'); await sleep(80); var nl0 = subActs(); closeMenu();
      R.info.nested = { list: nl, plain: nl0, head: g2.text.split('\r\n')[0], lines: g2.text.split('\r\n').length };
      R.chk.moNested = nl[0] === 'selCopyCols' && nl.indexOf('copyNestedTable') > 0 && g2.text.split('\r\n')[0] === 'V_ID\tH_JSON' && g2.text.split('\r\n').length === nAll + 1 && nl0.length > 0 && nl0.indexOf('selCopyCols') < 0;
      // (2026-12-17) a Format of fewer decimals given to the column selected: its figures are read again, from the values kept
      function sumOf() { var f = CS.figures().filter(function (x) { return x.k === 'sum'; })[0]; return f ? f.value : ''; }
      CS.clear(); await K.ctrl('V_AMOUNT'); var s0 = sumOf();
      P.setColOpt('V_AMOUNT', 'format', 'currency:0'); await sleep(600);
      var kept = K.trs().map(function (tr) { var c = K.cellOf(tr, 'V_AMOUNT'); return [c.getAttribute('data-pnb-raw'), c.textContent]; }), numOf = function (t) { return parseFloat(String(t).replace(/[$,]/g, '')); };
      var add = function (i) { return kept.reduce(function (a, v) { return a + numOf(v[i]); }, 0); }, real = '$' + Math.round(add(0)).toLocaleString('en-US'), shown = '$' + Math.round(add(1)).toLocaleString('en-US');
      R.info.round = { before: s0, after: sumOf(), real: real, shown: shown, n: CS.count() };
      R.chk.moRound = CS.count() === K.trs().length && real !== shown && s0 !== real && sumOf() === real;
      P.setColOpt('V_AMOUNT', 'format', null); await sleep(300); CS.clear();
    },
    // ...with Hide Empty Columns on (two columns of nothing but blanks, off screen): what is left to hide and the number the tip
    // gives go by the columns on screen; in a grouped view by those out of every group
    mselna: async function () {
      var K = await hsKit(), CS = K.CS, NA = window.Penumbra.naCols;
      NA.set('blank'); await sleep(500);
      function out() { return Array.prototype.filter.call(document.querySelectorAll('#tableHeader th'), function (t) { return t.getClientRects().length && t.getAttribute('data-column') !== '#'; }).map(function (t) { return t.getAttribute('data-colname'); }).join(); }
      function off(a) { return item(a).getAttribute('aria-disabled') === 'true'; }
      var scr = out();
      R.chk.saneNa = scr === 'V_ID,V_NAME,V_AMOUNT,V_STATUS' && K.shownNames().length === 6;
      await K.drag('V_NAME', 'V_STATUS'); rclick(fth('V_AMOUNT'));
      var t1 = K.tip(item('selOnlyCols')), o1 = [off('selHideCols'), off('selOnlyCols')]; closeMenu();
      await K.drag('V_ID', 'V_STATUS'); rclick(fth('V_AMOUNT'));
      var o2 = [off('selHideCols'), off('selOnlyCols')], n2 = K.title(); closeMenu();
      window.__toasts.length = 0; K.focusActive(); K.key('Delete'); await sleep(120);
      var d = { menu: !!menu(), toast: lastToast(), shown: K.shownNames().length }; closeMenu();
      R.info.flat = { screen: scr, tip: t1, some: o1, all: o2, title: n2, del: d };
      R.chk.naLeft = /^Hides the other column\. /.test(t1) && !o1[0] && !o1[1];
      R.chk.naAll = n2 === '4 columns selected' && o2[0] && o2[1];
      R.chk.naDel = !d.menu && /One column at least stays shown/.test(d.toast) && d.shown === 6;
      CS.clear();
      var okG = await oneClick('V_STATUS', 3); $('#expandAllGroups').trigger('click'); await sleep(500);
      var t = document.querySelector('#groupedResultsContainer .group-content > table'), h = function (k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); };
      var vis = Array.prototype.filter.call(t.tHead.rows[0].cells, function (x) { return x.getClientRects().length && x.getAttribute('data-column') !== '#'; }).map(function (x) { return x.getAttribute('data-colname'); });
      await K.drag(h(vis[0]), h(vis[vis.length - 1])); rclick(h(vis[1]));
      var o3 = [off('selHideCols'), off('selOnlyCols')]; closeMenu();
      R.chk.naGroup = okG && vis.length > 1 && vis.indexOf('V_LINK') < 0 && o3[0] && o3[1];
      // ...a search there keeps rows without an amount alone: every group leaves that column out too, the flat table behind them not yet
      var find = function (q) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', q); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); };
      find('Quiet'); await sleep(1200);
      t = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-content > table'), function (x) { return x.getClientRects().length; })[0];
      var vis2 = Array.prototype.filter.call(t.tHead.rows[0].cells, function (x) { return x.getClientRects().length && x.getAttribute('data-column') !== '#'; }).map(function (x) { return x.getAttribute('data-colname'); });
      CS.clear(); await K.drag(h(vis2[0]), h(vis2[vis2.length - 1])); rclick(h(vis2[vis2.length - 1]));
      var o4 = [off('selHideCols'), off('selOnlyCols')]; closeMenu();
      R.info.group = { ok: okG, vis: vis, all: o3, vis2: vis2, all2: o4, behind: document.getElementById('resultsTable').getAttribute('data-pnb-na') };
      R.chk.naGroupSearch = vis.indexOf('V_AMOUNT') >= 0 && vis2.length === vis.length - 1 && vis2.indexOf('V_AMOUNT') < 0 && o4[0] && o4[1];
      find(''); await sleep(700);
      CS.clear(); await flat(); NA.set('off'); await sleep(200);
    },
    // ...the page scrolled since the columns were picked: Hide, Show only and Delete leave the rows on screen where they are (the
    // focus went to the active cell, up the page, and the page with it). The names above run over several lines: rows above the
    // ones on screen get lower as their column goes
    mselkeep: async function () {
      var K = await hsKit(), CS = K.CS, sc = document.getElementById('results-wrapper'), trs = K.trs(), order0 = K.shownIds().join();
      trs.slice(0, 30).forEach(function (tr) { var td = K.cellOf(tr, 'V_NAME'); td.innerHTML += '<br>two<br>three<br>four'; });
      sc.style.overflowAnchor = 'none';   // (Safari has no scroll anchoring; with it, the browser itself keeps the rows in place)
      await sleep(60);
      function top() { var y = document.querySelector('#tableHeader th[data-column="#"]').getBoundingClientRect().bottom, r = trs.filter(function (t) { return t.isConnected && t.getBoundingClientRect().bottom > y + 1; })[0]; return r ? [trs.indexOf(r), Math.round(r.getBoundingClientRect().top - y)] : null; }
      async function keeps(name, run, done) {
        var ub = undoBtn(/Hid |Showing only/); if (ub) { ub.click(); await sleep(400); }
        CS.clear(); sc.scrollTop = 0; await sleep(80); await K.drag('V_NAME', 'V_AMOUNT');
        // the last of the tall rows ends under the headings, 10 px of the next one with it
        sc.scrollTop = 3200; await sleep(60); sc.scrollTop += trs[30].getBoundingClientRect().top - document.querySelector('#tableHeader th[data-column="#"]').getBoundingClientRect().bottom + 10; await sleep(150); var a = top(), act = CS.active();
        await run(); await sleep(500);
        var b = top(), s = K.shownNames().join(), f = CS.active();
        R.info[name] = { a: a, b: b, shown: s, row: f && trs.indexOf(f.parentNode), st: sc.scrollTop };
        R.chk[name] = !!a && !!b && a[0] > 20 && a[0] === b[0] && Math.abs(a[1] - b[1]) <= 2 && done(s) && !!act && trs.indexOf(act.parentNode) === 0 && !!f && trs.indexOf(f.parentNode) === 0 && document.activeElement === f;
      }
      R.chk.saneOrder = K.shownIds().join() === order0;
      await keeps('mkHide', async function () { rclick(fth('V_NAME')); await K.run('selHideCols'); }, function (s) { return s.indexOf('V_NAME') < 0 && s.indexOf('V_AMOUNT') < 0; });
      await keeps('mkDelete', async function () { K.key('Delete'); await sleep(120); K.key('Enter'); }, function (s) { return s.indexOf('V_NAME') < 0 && s.indexOf('V_AMOUNT') < 0; });
      await keeps('mkOnly', async function () { rclick(fth('V_NAME')); await K.run('selOnlyCols'); }, function (s) { return s === 'V_NAME,V_AMOUNT'; });
      var ub = undoBtn(/Showing only/); if (ub) { ub.click(); await sleep(400); }
      // the active cell in sight: its row stays, and the focus is in it
      CS.clear(); sc.scrollTop = 0; await sleep(80); await K.drag('V_NAME', 'V_AMOUNT'); var y0 = CS.active().getBoundingClientRect().top;
      rclick(fth('V_NAME')); await K.run('selHideCols'); await sleep(400); var f1 = CS.active();
      R.chk.mkNear = !!f1 && trs.indexOf(f1.parentNode) === 0 && Math.abs(f1.getBoundingClientRect().top - y0) <= 2 && sc.scrollTop === 0;
      ub = undoBtn(/Hid /); if (ub) { ub.click(); await sleep(400); } CS.clear();
    },
    // ...a Stacked group drawn again: from its heading's menu, by Delete (which names no heading), and with columns of another group
    ggselkeep: async function () {
      var K = gkKit(), H = await hsKit(), CS = H.CS, best = null;
      $('#expandAllGroups').trigger('click'); await sleep(500);
      K.wraps().forEach(function (w) { var n = w.querySelectorAll(':scope > .group-content > table > tbody > tr[data-row-index]').length; if (!best || n > best.n) { best = { n: n, p: K.pathOf(w) }; } });
      K.P = best.p; R.info.best = [best, glOn()];
      R.chk.saneStacked = !glOn() && best.n > 30;
      async function pick() { var b = K.box(K.P); b.scrollTop = 0; await sleep(60); CS.clear(); return await H.drag(K.th('V_NAME'), K.th('V_AMOUNT')); }
      async function undo() { var u = undoBtn(/Hid V_NAME and V_AMOUNT/); if (u) { u.click(); } await sleep(800); return !!u && K.shown('V_NAME') && K.shown('V_AMOUNT'); }
      var gone = function () { return !K.shown('V_NAME') && !K.shown('V_AMOUNT'); };
      await pick();
      await K.keeps('skMenu', async function () { rclick(K.th('V_NAME')); await H.run('selHideCols'); return gone(); }, { into: true });
      await undo(); await pick();
      await K.keeps('skDelete', async function () { H.key('Delete'); await sleep(120); H.key('Enter'); await sleep(60); return gone(); }, { into: true });
      await undo();
      // the columns of another group, up the page from the one on screen
      var other = K.wraps().filter(function (w) { return K.pathOf(w) !== K.P && w.querySelector(':scope > .group-content > table'); })[0], ot = other.querySelector(':scope > .group-content > table');
      other.scrollIntoView({ block: 'center' }); await sleep(100); CS.clear();
      await H.drag(ot.tHead.querySelector('th[data-colname="V_NAME"]'), ot.tHead.querySelector('th[data-colname="V_AMOUNT"]'));
      await K.keeps('skOther', async function () { H.key('Delete'); await sleep(120); H.key('Enter'); await sleep(60); return gone(); }, { into: true });
      await undo(); CS.clear();
    },
    // ...columns of two groups: Delete asks once and hides them; the same column in both is one column: its words, its values to
    // filter; This entire column's tip says whose rows
    ggseltwo: async function () {
      var K = await hsKit(), CS = K.CS, order0 = K.shownIds().join();
      $('#expandAllGroups').trigger('click'); await sleep(500);
      var tabs = function () { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table')); }, h = function (t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); };
      var t = tabs();
      await K.drag(h(t[0], 'V_NAME'), h(t[0], 'V_AMOUNT')); await K.ctrl(h(t[1], 'V_AMOUNT')); await K.ctrl(h(t[1], 'V_DATE'));
      var ev = K.key('Delete'); await sleep(150);
      var q = [ev.defaultPrevented, K.title()]; K.key('Enter'); await sleep(700);
      var s = K.shownNames(), ub = undoBtn(/Hid V_NAME, V_AMOUNT and V_DATE\./);
      R.info.del = { q: q, shown: s, undo: !!ub };
      R.chk.gtDelete = q[0] && q[1] === 'Hide 3 columns?' && s.indexOf('V_NAME') < 0 && s.indexOf('V_AMOUNT') < 0 && s.indexOf('V_DATE') < 0 && s.indexOf('V_ID') >= 0 && !!ub;
      if (ub) { ub.click(); } await sleep(800);
      // one column of both groups
      t = tabs(); CS.clear(); await K.ctrl(h(t[0], 'V_NAME')); await K.ctrl(h(t[1], 'V_NAME'));
      rclick(h(t[0], 'V_NAME'));
      var a = acts(), labs = ['selHideCols', 'selOnlyCols'].map(function (x) { return K.lab(item(x)); }), tp = K.tip(item('selHideCols')), say = [K.title(), K.lab(item('selCopyCols'))];
      closeMenu(); K.focusActive(); var ev2 = K.key('Delete'); await sleep(150); var q2 = [ev2.defaultPrevented, K.title()]; closeMenu(); await sleep(60);
      R.info.same = { undone: K.shownIds().join() === order0, title: CS.columns() && CS.columns().n, acts: a, labs: labs, tip: tp, q: q2 };
      R.chk.gtSame = labs.join() === 'Hide this column,Show only this column' && /brings it back$/.test(tp) && q2[0] && q2[1] === 'Hide V_NAME?';
      R.chk.gtFilter = a.indexOf('selFilter') >= 0 && a.indexOf('selExclude') >= 0;
      // two different ones: no filter, as in one table
      await K.ctrl(h(t[1], 'V_DATE')); rclick(h(t[0], 'V_NAME'));
      R.chk.gtNoFilter = acts().indexOf('selFilter') < 0 && K.lab(item('selHideCols')) === 'Hide these columns'; say.push(K.title(), K.lab(item('selCopyCols'))); closeMenu(); CS.clear();
      R.info.say = say;
      R.chk.gtCount = say.join('|') === '1 column selected in 2 groups|Copy this column|2 columns selected in 2 groups|Copy these columns';
      rclick(h(t[0], 'V_ID')); sub('copyMenu'); await sleep(80); var tg = K.tip(item('copyColumn')); closeMenu();
      await flat(); rclick(fth('V_ID')); sub('copyMenu'); await sleep(80); var tf = K.tip(item('copyColumn')); closeMenu();
      R.info.tips = [tg, tf];
      R.chk.gtTip = /^Its heading and every row of this group the filter keeps: /.test(tg) && /^Its heading and every row the filter keeps, on every page: /.test(tf);
    },
    // ...Table Info's columns, its filter leaving 12 of 50 rows: a copy takes those 12, and nothing says it takes them all
    mseltinfo: async function () {
      var K = await hsKit(), CS = K.CS;
      var x = '<div id="tiFake" style="position:fixed;inset:40px;z-index:100000;background:#fff;overflow:auto"><div class="table-info-panel active"><table class="infobox-drill-table" style="width:100%"><thead><tr>' +
        ['COLUMN_NAME', 'DATA_TYPE', 'NULLABLE'].map(function (c) { return '<th scope="col" tabindex="0" aria-sort="none" data-sort-type="text">' + c + ' <span class="sort-icon" aria-hidden="true">&#9650;&#9660;</span></th>'; }).join('') + '</tr></thead><tbody>';
      for (var i = 0; i < 50; i++) { x += '<tr><td data-sort-val="C' + i + '">COL_' + i + '</td><td data-sort-val="x">VARCHAR2</td><td data-sort-val="Y">Y</td></tr>'; }
      $('body').append(x + '</tbody></table></div></div>'); await sleep(200);
      var T = document.querySelector('#tiFake table'), hs = T.tHead.rows[0].cells;
      Array.prototype.forEach.call(T.tBodies[0].rows, function (r, j) { r.style.display = j % 4 === 0 && j < 48 ? '' : 'none'; }); await sleep(100);
      var n = await K.drag(hs[0], hs[1]); rclick(hs[0]);
      var st = K.stats(), tp = K.tip(item('selCopyCols')), pg = document.querySelector('.pnb-csel-page'), g = await K.copied(function () { return K.run('selCopyCols'); });
      R.info.ti = { n: n, title: CS.columns() && CS.columns().n, stats: st, tip: tp, page: pg && !pg.hidden ? pg.title : '', lines: g.text.split('\r\n').length, said: lastToast() };
      R.chk.tiCopy = n === 24 && g.text.split('\r\n').length === 13 && g.text.indexOf('COLUMN_NAME\tDATA_TYPE\r\n') === 0 && lastToast() === 'Copied 2 columns with their headings: 12 rows';
      R.chk.tiSaid = st === '' && tp.indexOf('Their headings and the 12 rows shown: ') === 0;
      closeMenu(); CS.clear(); $('#tiFake').remove();
    },
    // ...a snapshot comparison: its Copy lists offer the column, and the columns selected (Ctrl+C copied them there already)
    ggcmpsel: async function () {
      var K = await hsKit(), CS = K.CS, X = window.__GKX || {}, cont = function () { return document.getElementById('snapshotComparisonContainer'); };
      ['action_overlay', 'manageSnapshotsLightbox'].forEach(function (id) { if (!document.getElementById(id)) { $('body').append('<div id="' + id + '"></div>'); } });
      if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
      var all = (X.rows ? X.rows() : []).map(function (m) { var o = {}; m.forEach(function (v, k) { if (k !== '#') { o[k] = v; } }); return o; }), fake = {};
      Object.keys(all[0] || {}).forEach(function (k) { fake[k] = 'zz-gone'; });
      X.run({ compressedData: X.pack(JSON.stringify(all.slice(2).concat([fake]).map(function (r) { return { rowData: r }; }))), name: 'harness' });
      var up = await until(function () { return document.body.classList.contains('snapshot-comparison-active') && !!cont() && cont().querySelectorAll(':scope > .group-wrapper').length === 3; }, 20000);
      await sleep(600);
      var w = up ? Array.prototype.filter.call(cont().querySelectorAll(':scope > .group-wrapper'), function (x) { return x.getAttribute('data-group-key') === 'Unchanged Rows'; })[0] : null;
      if (w && !w.classList.contains('open')) { w.querySelector('.group-header').click(); await sleep(500); }
      var t = w ? w.querySelector('.group-content > table') : null;
      R.chk.saneCmp = !!t && t.tBodies[0].rows.length === all.length - 2;
      if (!t) return;
      var n = t.tBodies[0].rows.length, h = function (k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }, c = function (r, k) { return t.tBodies[0].rows[r].querySelector('td[data-column="' + h(k).getAttribute('data-column') + '"]'); };
      function names(i) { return Array.prototype.map.call(t.tBodies[0].rows, function (tr) { return tr.querySelector('td[data-column="' + h(i).getAttribute('data-column') + '"]').textContent.trim(); }); }
      // nothing selected: a heading's list, a cell's, the row numbers'
      rclick(h('V_NAME')); sub('cmpCopyMenu'); await sleep(80);
      var hl = subActs(), lab = K.lab(item('copyColumn'));
      var g1 = await K.copied(function () { return K.run('copyColumn'); }), s1 = lastToast();
      closeMenu(); rclick(c(3, 'V_AMOUNT')); sub('cmpCopyMenu'); await sleep(80);
      var cl = subActs(), g2 = await K.copied(function () { return K.run('copyColumn'); });
      closeMenu(); rclick(h('#')); sub('cmpCopyMenu'); await sleep(60);
      var num = acts().concat(subActs() || []);
      closeMenu();
      R.info.plain = { head: hl, cell: cl, num: num, lab: lab, lines: [g1.text.split('\r\n').length, g2.text.split('\r\n').length], said: s1 };
      R.chk.mxCmpHead = hl.join() === 'cmpCopyName,copyColumn' && lab === 'This entire column' && g1.text === ['V_NAME'].concat(names('V_NAME')).join('\r\n') && s1 === 'Copied 1 column with its heading: all ' + n + ' rows of this group';
      R.chk.mxCmpCell = cl.indexOf('cmpCopy') === 0 && cl.indexOf('copyColumn') === cl.indexOf('cmpCopyRow') + 1 && cl.indexOf('selCopyCols') < 0 && g2.text.split('\r\n').length === n + 1 && g2.text.indexOf('V_AMOUNT\r\n') === 0;
      R.chk.mxCmpNum = num.indexOf('copyColumn') < 0;
      // two whole columns: their list leads with them, on a heading of theirs and on a cell; the copy is Ctrl+C's
      var k2 = await K.drag(h('V_NAME'), h('V_AMOUNT'));
      rclick(h('V_AMOUNT')); sub('cmpCopyMenu'); await sleep(80);
      var h2 = subActs(), g3 = await K.copied(function () { return K.run('selCopyCols'); }), s3 = lastToast();
      closeMenu(); await K.drag(h('V_NAME'), h('V_AMOUNT'));
      rclick(c(2, 'V_NAME')); sub('cmpCopyMenu'); await sleep(80);
      var c2 = subActs(), l2 = K.lab(item('selCopyCols')); closeMenu();
      if (CS.count() !== 2 * n) { await K.drag(h('V_NAME'), h('V_AMOUNT')); }
      rclick(h('V_STATUS')); sub('cmpCopyMenu'); await sleep(80); var o2 = subActs(); closeMenu();
      if (CS.count() !== 2 * n) { await K.drag(h('V_NAME'), h('V_AMOUNT')); }
      rclick(c(2, 'V_STATUS')); sub('cmpCopyMenu'); await sleep(80); var o3 = subActs(); closeMenu();
      R.info.sel = { n: k2, head: h2, cell: c2, lab: l2, out: [o2, o3], lines: g3.text.split('\r\n').length, said: s3 };
      R.chk.mxCmpSel = k2 === 2 * n && h2.join() === 'selCopyCols,cmpCopyName,copyColumn' && c2[0] === 'selCopyCols' && l2 === 'The selected columns' && g3.text.split('\r\n').length === n + 1 && g3.text.indexOf('V_NAME\tV_AMOUNT\r\n') === 0 &&
        s3 === 'Copied 2 columns with their headings: all ' + n + ' rows of this group';
      R.chk.mxCmpOut = o2.indexOf('selCopyCols') < 0 && o2.indexOf('copyColumn') > 0 && o3.indexOf('selCopyCols') < 0 && o3.indexOf('copyColumn') > 0;
      // (2026-12-17, selswap) ...their Column widths, where its own are: on a heading or a cell of theirs; another column keeps its own words
      var H = window.Penumbra.colWidthsHost, mine = function () { return Object.keys(H.state().user).sort().join(); }, b0 = mine();
      var again = async function () { closeMenu(); if (CS.count() !== 2 * n) { await K.drag(h('V_NAME'), h('V_AMOUNT')); } };
      var fitLab = function (x) { rclick(x); sub('width'); return K.lab(item('fit')); };
      await again(); var f1 = fitLab(h('V_NAME')); await again(); var f2 = fitLab(c(2, 'V_AMOUNT')); await K.run('fit'); var m5 = mine(), s5 = lastToast();
      var ub5 = document.querySelectorAll('.zz-toast .pnb-colw-undo'); if (ub5.length) { ub5[ub5.length - 1].click(); } await sleep(200);
      var b5 = mine(); await again(); var f3 = fitLab(h('V_STATUS')); closeMenu();
      R.info.wid = { head: f1, cell: f2, mine: m5, toast: s5, back: b5, other: f3 };
      R.chk.mxCmpWid = f1 === 'Fit these column widths to contents' && f2 === f1 && m5 === 'V_AMOUNT,V_NAME' && /2 column widths fitted to content/.test(s5) && b5 === b0 && f3 === 'Fit this column width to contents';
      // one column selected: This entire column says it
      await K.drag(h('V_NAME'), h('V_AMOUNT'), h('V_NAME')); rclick(c(2, 'V_NAME')); sub('cmpCopyMenu'); await sleep(80);
      var o4 = subActs(); closeMenu(); CS.clear();
      R.chk.mxCmpOne = o4.indexOf('selCopyCols') < 0 && o4.indexOf('copyColumn') > 0;
    },
    // (2026-11-03, menufix) Freeze past the first five greyed with its reason; the '#' heading's Copy (the view link alone);
    // the summary row's menu: the types (None first, the one in force ticked, no Custom Formula), a pick redraws the footer,
    // Copy this value, the badges switch (the footer's badge goes, the types stay), Clear all last; the label cell; the
    // keyboard; None (with its Undo); a viewer kept out of column customization (no types, no switch)
    mfix: async function () {
      var H = A();
      var ths = Array.prototype.filter.call(document.querySelectorAll('#tableHeader th'), function (t) { return t.offsetParent !== null && t.style.display !== 'none'; });
      var far = ths[H.frozenMax] || null;
      closeMenu(); rclick(far);
      var fz = item('freeze');
      R.chk.freezeGrey = !!far && far !== ths[ths.length - 1] && !!fz && fz.getAttribute('aria-disabled') === 'true' && /^past the first 5$/.test(fz.getAttribute('title') || '');
      R.info.fz = { n: ths.length, far: far && far.getAttribute('data-colname'), acts: acts() };
      closeMenu();
      var VL = window.PenumbraViewLink, keep = VL ? { av: VL.available, cp: VL.copy } : null, calls = 0;
      if (VL) { VL.available = function () { return true; }; VL.copy = function () { calls++; return Promise.resolve({}); }; }
      try {
        rclick(document.querySelector('#tableHeader th[data-column="#"]'));
        R.info.numHead = acts();
        sub('copyMenu'); await sleep(100);   // (menufix2 P7) under Copy, as Link to this view
        var nl = item('copyViewLink');
        if (nl) { nl.click(); await sleep(300); }
        R.chk.numLink = !!nl && calls === 1;
      } finally { if (keep) { VL.available = keep.av; VL.copy = keep.cp; } closeMenu(); }
      var ftd = function () { return document.querySelector('#resultsTable tfoot tr.total-row-data td[data-sum-col="V_AMOUNT"]'); };
      if (typeof H.sumPick === 'function') { H.sumPick('V_AMOUNT', 'sum'); await sleep(900); }
      var fc = ftd(), opened = !!fc && rclick(fc) && !!menu(), a = acts(), hd = menu() && menu().querySelector('.pnb-hm-head');
      R.chk.sumMenu = opened && !!hd && hd.textContent === 'Summary' && a[0] === 'sum-none' && a[1] === 'sum-sum' && a.indexOf('sum-avg') > 1 && a.indexOf('sum-formula') < 0
        && item('sum-sum').getAttribute('aria-checked') === 'true' && item('sum-none').getAttribute('aria-checked') === 'false' && !!fc && fc.classList.contains('pnb-hm-for');
      R.chk.sumTail = a.indexOf('sumCopy') > 0 && a.indexOf('options') > a.indexOf('sumCopy') && a.indexOf('sumBadges') > a.indexOf('options') && a[a.length - 1] === 'clearPrefs';
      R.info.sum = { a: a, ft: fc ? fc.outerHTML.slice(0, 240) : null };
      var avg = item('sum-avg'); if (avg) avg.click();
      await sleep(900);
      R.chk.sumPick = !!ftd() && ftd().getAttribute('data-sum-type') === 'avg' && !menu() && !document.querySelector('#resultsTable tfoot .pnb-hm-for');
      var badgeBefore = !!(ftd() && ftd().querySelector('.pnb-sum-badge'));
      rclick(ftd());
      var bi = item('sumBadges'), wasOn = !!bi && bi.getAttribute('aria-checked') === 'true';
      if (bi) bi.click();
      await sleep(900);
      R.chk.sumBadges = badgeBefore && wasOn && !!ftd() && !ftd().querySelector('.pnb-sum-badge') && H.sumBadgesOn() === false;
      rclick(ftd());
      R.chk.sumNoBadge = !!item('sum-avg') && !!item('sumBadges') && item('sumBadges').getAttribute('aria-checked') === 'false';
      closeMenu();
      var lab = document.querySelector('#resultsTable tfoot tr.total-row-data td.pnb-sum-label');
      rclick(lab);
      var la = acts();
      R.chk.sumLabel = !!lab && la.join() === 'sumBadges,clearPrefs';
      R.info.lab = la;
      closeMenu();
      if (typeof H.setSumBadges === 'function') { H.setSumBadges(true); await sleep(600); }
      R.chk.sumKbd = !!ftd() && rclick(ftd(), true) && !!menu() && document.activeElement === item('sum-none');
      closeMenu();
      // None, with another column's summary keeping the row: the cell empties, the badge's Undo notice; that empty cell's
      // menu has None ticked
      if (typeof H.sumPick === 'function') { H.sumPick('V_NAME', 'count'); await sleep(900); }
      var nT = (window.__HC_MAIN_TOASTS || []).length;
      rclick(ftd());
      var nn = item('sum-none'); if (nn) nn.click();
      await sleep(900);
      R.chk.sumNone = !ftd() && (window.__HC_MAIN_TOASTS || []).slice(nT).some(function (t) { return /Undo/i.test(t); });
      var amtId = fth('V_AMOUNT') ? fth('V_AMOUNT').getAttribute('data-column') : null;
      var emp = amtId !== null ? document.querySelector('#resultsTable tfoot tr.total-row-data td[data-column="' + amtId + '"]') : null;
      R.chk.sumNoneTick = !!emp && rclick(emp) && !!item('sum-none') && item('sum-none').getAttribute('aria-checked') === 'true' && !item('sumCopy');
      closeMenu();
      if (typeof H.sumPick === 'function') { H.sumPick('V_AMOUNT', 'sum'); await sleep(900); }
      var wasAdmin = window.penumbra_vars.isAdmin, wasHide = window._penumbraHideColumns, wasOpts = window._penumbraHideColOptions;
      window.penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
      try {
        // (2026-12-04, optsplit) Column Organization closed alone: the summary picks, Column options... and the badges stay
        // (column options, Column Options' own View Option); Column Options closed: none of them
        rclick(ftd());
        var oa = acts();
        R.chk.sumOrgOpen = !!menu() && oa.indexOf('sum-sum') >= 0 && oa.indexOf('sum-none') >= 0 && oa.indexOf('sumBadges') >= 0 && oa.indexOf('options') >= 0;
        R.info.orgOnly = oa;
        closeMenu();
        window._penumbraHideColOptions = true;
        rclick(ftd());
        var ra = acts();
        R.chk.sumRestr = !!menu() && ra.indexOf('sum-sum') < 0 && ra.indexOf('sum-none') < 0 && ra.indexOf('sumBadges') < 0 && ra.indexOf('options') < 0;
        R.info.restr = ra;
      } finally { closeMenu(); window.penumbra_vars.isAdmin = wasAdmin; window._penumbraHideColumns = wasHide; window._penumbraHideColOptions = wasOpts; }
    },
    // (2026-11-03, menufix) the group band and the List row end with Clear all customizations..., under a separator; the
    // grouped view's summary row has the summary menu
    ggfix: async function () {
      var band = tops()[0] ? tops()[0].querySelector(':scope > .group-header') : null;
      rclick(band);
      var a = acts(), ci = item('clearPrefs');
      R.chk.bandClear = a.length > 3 && a.indexOf('clearPrefs') === a.length - 1 && !!ci && !!ci.previousElementSibling && ci.previousElementSibling.classList.contains('pnb-hm-sep');
      closeMenu();
      if (typeof A().sumPick === 'function') { A().sumPick('V_AMOUNT', 'sum'); await sleep(1000); }
      var gft = document.querySelector('#groupedResultsContainer tfoot tr.total-row-data td[data-sum-col="V_AMOUNT"]');
      R.chk.gSumMenu = !!gft && rclick(gft) && acts()[1] === 'sum-sum';
      closeMenu();
      $('#collapseAllGroups').trigger('click');   // (as gglist: the List layout is offered on collapsed groups)
      await sleep(250);
      band = tops()[0] ? tops()[0].querySelector(':scope > .group-header') : null;
      await choose(band, 'gList');
      await sleep(500);
      var row = document.querySelector('#pnbGroupList .pnb-gl-item');
      rclick(row);
      var b = acts();
      R.chk.listClear = !!row && b.length > 3 && b.indexOf('clearPrefs') === b.length - 1;
      R.info.gx = { band: a, list: b, gft: !!gft };
      closeMenu();
    },
    // (2026-11-03, menufix2) the row standing in for the summary on a page before the last ("View Last Page to see the
    // summary row"): its menu (View the last page, Show every row on one page, the badges switch, Clear all), over the
    // link too; View the last page goes there (the summary shows); Show every row on one page shows them all
    mfix2: async function () {
      var H = A();
      if (typeof H.sumPick === 'function') { H.sumPick('V_AMOUNT', 'sum'); await sleep(900); }
      var lr = document.querySelector('#resultsTable tfoot tr.total-row-link'), ltd = lr ? lr.querySelector('td') : null, lk = document.getElementById('viewLastPageLink');
      var shownLink = !!lr && lr.style.display !== 'none' && lr.getClientRects().length > 0;
      var op = !!ltd && rclick(ltd) && !!menu(), a = acts();
      R.chk.linkMenu = shownLink && op && a.join() === 'sumLastPage,sumAllRows,sumBadges,clearPrefs' && menu().querySelector('.pnb-hm-name').textContent === 'Summary row';
      R.info.link = { shown: shownLink, acts: a, page: (document.getElementById('pageInfo') || {}).textContent };
      closeMenu();
      R.chk.linkOnLink = !!lk && rclick(lk) && acts()[0] === 'sumLastPage';
      // (this harness has no pager buttons: the link's own click - its handler presses Last page - is what is checked)
      var lkClicks = 0, lkSpy = function (ev) { if (ev.target && ev.target.id === 'viewLastPageLink') lkClicks++; };
      document.addEventListener('click', lkSpy, true);
      var go = item('sumLastPage'); if (go) { go.click(); }
      await sleep(700);
      document.removeEventListener('click', lkSpy, true);
      R.chk.linkLast = !!go && lkClicks === 1;
      R.info.last = { page: (document.getElementById('pageInfo') || {}).textContent, go: !!go, lpb: !!document.getElementById('lastPageBtn'), lk: !!document.getElementById('viewLastPageLink'), menuOpen: !!menu() };
      var fb = document.getElementById('firstPageBtn'); if (fb) { fb.click(); await sleep(500); }
      rclick(document.querySelector('#resultsTable tfoot tr.total-row-link td'));
      var al = item('sumAllRows'); if (al) { al.click(); }
      await sleep(1200);
      R.chk.linkAll = !!al && document.getElementById('rowsPerPageSelector').value === 'all' && document.querySelector('#resultsTable tfoot tr.total-row-data').style.display !== 'none';
    },
    // (2026-12-07, marksweep) ...and its two ways to the summary while Pagination Controls is off: a viewer has every row on one page
    // then, so an editor sees them marked, the rest of that menu plain, and nothing marked while the option is on
    mpgmark: async function () {
      var H = A(), box = document.getElementById('viewOptionPagination'), made = !box, K = uhKit(R);
      if (made) { box = document.createElement('input'); box.type = 'checkbox'; box.id = 'viewOptionPagination'; box.style.display = 'none'; document.body.appendChild(box); }
      if (typeof H.sumPick === 'function') { H.sumPick('V_AMOUNT', 'sum'); await sleep(900); }
      var td = document.querySelector('#resultsTable tfoot tr.total-row-link td');
      function seen(who, on) { K.as(who, null); box.checked = on; return K.walk(function () { rclick(td); }); }
      function marks(w) { return w.filter(function (x) { return x.m; }).map(function (x) { return x.p; }).join(); }
      try {
        var on = seen('editor', true), off = seen('editor', false), vw = seen('viewer', false);
        R.info.pg = { acts: on.map(function (x) { return x.p; }), off: off.map(function (x) { return x.p + (x.m ? '*' : ''); }), t: off.slice(0, 2).map(function (x) { return x.t; }), a: off.slice(0, 2).map(function (x) { return x.a; }) };
        R.chk.pgOn = on.length >= 4 && on[0].p === 'sumLastPage' && on[1].p === 'sumAllRows' && marks(on) === '';
        R.chk.pgOff = marks(off) === 'sumLastPage,sumAllRows' && off.map(function (x) { return x.p + x.l; }).join() === on.map(function (x) { return x.p + x.l; }).join();
        R.chk.pgSays = off.slice(0, 2).every(function (x, i) { return on[i].t !== '' && x.t.indexOf(on[i].t + ' -- EDITORS ONLY') === 0 && x.a === on[i].l + ' (hidden from viewers)' && x.dash; });
        R.chk.pgViewer = marks(vw) === '';
      } finally { K.restore(); if (made) { box.parentNode.removeChild(box); } }
    },
    // (2026-11-03, pgflt; the user) Filter to this page: in a cell's Filter list (after At least / At most, before Click to
    // filter), on the '#' heading, in the last-page row's menu; it writes the page's row numbers (a range on an unsorted
    // page, the set of them once sorted) in place of a # condition already there; greyed with one page and with All
    mpage: async function () {
      PG_HIDE = false;
      function visTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); }); }
      function nums() { return visTrs().map(function (tr) { var h = tr.querySelector('td[data-column="#"]'); return h ? parseInt(h.textContent, 10) : NaN; }); }
      function cellAt(name, i) { var t = fth(name), tr = visTrs()[i || 0]; return (t && tr) ? tr.querySelector('td[data-column="' + t.getAttribute('data-column') + '"]') : null; }
      function setBox(q) { var s = document.getElementById('tableSearch'); s.value = q; $(s).trigger('input'); s.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, which: 13, bubbles: true })); $(s).trigger($.Event('keyup', { key: 'Enter', keyCode: 13, which: 13 })); }
      function pgItem() { var p = subPanel(); return p ? p.querySelector('[data-act="pageFilter"]') : null; }
      function sameSet(a, b) { a = a.slice().sort(function (x, y) { return x - y; }); b = b.slice().sort(function (x, y) { return x - y; }); return a.join() === b.join(); }
      var rpp = document.getElementById('rowsPerPageSelector'), rpp0 = rpp.value;
      SUBS.pageFilter = 'filterMenu';
      setBox(''); await sleep(600);
      // a cell: its Filter list holds it, a separator before it, Click to filter after it; its note the page's rows
      var c0 = cellAt('V_NAME', 0), n0 = nums();
      closeMenu(); rclick(c0); sub('filterMenu'); await sleep(100);
      var l0 = subActs(), pi = pgItem(), pv = pi ? pi.previousElementSibling : null;
      R.info.cell = { list: l0, page: (document.getElementById('pageInfo') || {}).textContent, n: n0.length, title: pi ? pi.getAttribute('title') : null, note: pi ? pi.textContent : null };
      R.chk.pgCell = !!pi && pi.getAttribute('aria-disabled') !== 'true' && l0.indexOf('pageFilter') === l0.indexOf('clickFilter') - 1 && l0.indexOf('pageFilter') > l0.indexOf('filter')
        && !!pv && pv.classList.contains('pnb-hm-sep') && pi.textContent.indexOf(n0.length + ' rows') >= 0 && /saved view/.test(pi.getAttribute('title') || '');
      closeMenu();
      // run on the unsorted first page: a range of its numbers; only its rows left, on one page, the summary under them
      await choose(cellAt('V_NAME', 0), 'pageFilter'); await sleep(900);
      var q1 = searchVal(), lo = Math.min.apply(null, n0), hi = Math.max.apply(null, n0), tf = document.querySelector('#resultsTable tfoot tr.total-row-data');
      R.info.run = { q: q1, shown: nums().length, lo: lo, hi: hi };
      R.chk.pgRun = q1.indexOf('# >= ' + lo) >= 0 && q1.indexOf('# <= ' + hi) >= 0 && q1.indexOf('/^(?:') < 0 && sameSet(nums(), n0) && (!tf || tf.style.display !== 'none');
      // now one page: greyed, saying why
      closeMenu(); rclick(cellAt('V_NAME', 0)); sub('filterMenu'); await sleep(100);
      var p1 = pgItem();
      R.chk.pgOne = !!p1 && p1.getAttribute('aria-disabled') === 'true' && /only one page/i.test(p1.getAttribute('title') || p1.textContent || '');
      R.info.one = p1 ? [p1.getAttribute('aria-disabled'), p1.getAttribute('title'), p1.textContent] : null;
      closeMenu();
      // sorted, with a # condition already in the box: the page's own set of numbers in its place
      setBox(''); await sleep(900); setBox('# >= 1'); await sleep(1200);
      R.info.reset = (document.getElementById('pageInfo') || {}).textContent;
      A().sort(fth('V_NAME'), 'desc'); await sleep(700);
      var n2 = nums();
      await choose(cellAt('V_NAME', 0), 'pageFilter'); await sleep(900);
      var q2 = searchVal();
      R.info.sorted = { q: q2, before: n2, after: nums() };
      R.chk.pgSorted = q2.indexOf('# = /^(?:') >= 0 && sameSet(nums(), n2);
      R.chk.pgReplace = q2.indexOf('>=') < 0 && (q2.match(/#/g) || []).length === 1;
      A().sort(fth('V_NAME'), null); await sleep(500);
      setBox(''); await sleep(700);
      // the '#' heading and the last-page row offer it too
      closeMenu(); rclick(document.querySelector('#tableHeader th[data-column="#"]'));
      var hi1 = item('pageFilter');
      R.chk.pgNumHead = !!hi1 && hi1.getAttribute('aria-disabled') !== 'true' && hi1.closest('#pnbHeadMenu') === menu();
      R.info.head = acts();
      closeMenu();
      var lr = document.querySelector('#resultsTable tfoot tr.total-row-link td');
      if (lr) { rclick(lr); }
      var la = acts();
      R.info.link = la;
      R.chk.pgLink = !!lr && la.indexOf('pageFilter') === la.indexOf('sumAllRows') + 1;
      closeMenu();
      // Rows per page All: greyed, saying why
      rpp.value = 'all'; $(rpp).trigger('change'); await sleep(900);
      closeMenu(); rclick(cellAt('V_NAME', 0)); sub('filterMenu'); await sleep(100);
      var p3 = pgItem();
      R.chk.pgAll = !!p3 && p3.getAttribute('aria-disabled') === 'true' && /All/.test(p3.getAttribute('title') || p3.textContent || '');
      R.info.all = p3 ? [p3.getAttribute('aria-disabled'), p3.getAttribute('title'), p3.textContent] : null;
      closeMenu();
      rpp.value = rpp0; $(rpp).trigger('change'); await sleep(700);
      PG_HIDE = true;
    },
    // (dtpick, 2026-11-05) a date column's Chart by list: last in the column's tools (Clear all after it), As is first,
    // then every grouping its dates are precise enough for (no Hour on dates without a time), the span's pick named
    // (suggested); each runs Chart this column with its grouping; none on text or number columns, none where the
    // chart builder's button is not shown
    mchart: async function () {
      var P = window.Penumbra, H = A(), keepC = H.chartColumn, calls = [];
      // the harness page keeps the toolbar hidden: show the chart builder's button, as a report with results does
      var vb0 = document.getElementById('visualizeBtn');
      R.info.visBefore = vb0 ? jQuery('#visualizeBtn').is(':visible') : 'absent';
      var vbMade = !vb0;
      if (!vb0) { vb0 = document.createElement('span'); vb0.id = 'visualizeBtn'; document.body.appendChild(vb0); }   // (this harness page has no toolbar)
      if (!jQuery('#visualizeBtn').is(':visible')) { document.body.appendChild(vb0); vb0.style.display = 'inline-block'; vb0.style.width = '20px'; vb0.style.height = '20px'; }
      R.info.vis = jQuery('#visualizeBtn').is(':visible');
      closeMenu(); rclick(fth('V_DATE')); await sleep(50);
      var a = acts(), ci = a.indexOf('chartByList'), gi = Math.max(a.indexOf('groupBy'), a.indexOf('groupByList')), li = a.indexOf('clearPrefs');
      R.info.acts = a;
      R.chk.chItem = ci >= 0 && ci > gi && li === a.length - 1 && ci === li - 1;
      var it = item('chartByList');
      if (it) { it.click(); await sleep(100); }
      var sa = it ? subActs() : [], sl = it ? subLabels() : [];
      R.info.sub = { acts: sa, labels: sl };
      var want = ['chartAs-raw', 'chartAs-year', 'chartAs-fy', 'chartAs-yq', 'chartAs-fyq', 'chartAs-ym', 'chartAs-quarter', 'chartAs-fquarter', 'chartAs-month', 'chartAs-monthnum', 'chartAs-dow'];
      R.chk.chList = sa.join() === want.join() && /^As is/.test(sl[0] || '') && sl.indexOf('Fiscal Year') >= 0 && sl.some(function (l) { return /^Fiscal Year . Quarter/.test(l); });
      R.chk.chNoHour = sa.length > 0 && sa.indexOf('chartAs-hour') < 0;
      // 300 rows of many dates: a period is the suggestion, never As is; exactly one
      var sug = sl.filter(function (l) { return / \(suggested\)$/.test(l); });
      R.chk.chSuggest = sug.length === 1 && !/^As is/.test(sug[0]);
      R.info.suggested = sug;
      // each runs Chart this column with its grouping
      H.chartColumn = function (c, s) { calls.push([c, s]); return true; };
      try {
        var fy = item('chartAs-fy'); if (fy) { fy.click(); await sleep(50); }
        closeMenu(); rclick(fth('V_DATE')); await sleep(50); if (sub('chartByList')) { await sleep(100); var raw = item('chartAs-raw'); if (raw) { raw.click(); await sleep(50); } }
      } finally { H.chartColumn = keepC; }
      R.info.calls = calls;
      R.chk.chRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', 'fy'], ['V_DATE', 'raw']]);
      closeMenu();
      // not on a text column ((numchart, 2026-11-06) a number column's list is of X axes: scenario mnchart)
      rclick(fth('V_NAME')); await sleep(50); var an = acts(); closeMenu();
      R.chk.chText = an.indexOf('chartByList') < 0 && an.length > 0;
      // not where the chart builder's button is hidden
      var vb = document.getElementById('visualizeBtn'), vd = vb ? vb.style.display : '';
      if (vb) vb.style.display = 'none';
      try { rclick(fth('V_DATE')); await sleep(50); var ah = acts(); closeMenu(); R.chk.chHidden = !!vb && ah.length > 0 && ah.indexOf('chartByList') < 0; }
      finally { if (vb) vb.style.display = vd; }
      if (vbMade && vb0.parentNode) vb0.parentNode.removeChild(vb0);
    },
    // (dtpick B, 2026-11-05) the start/end pair's Chart active by list (main.js headerMenu.activeVariants; stubbed here:
    // this fixture has one date column - chartinv section B drives the real pair): after Chart by, Clear all after it,
    // each period an entry, the span's pick named (suggested), each running Chart active by with its grouping; none
    // where activeVariants offers none
    mactive: async function () {
      var H = A(), keepV = H.activeVariants, keepC = H.chartActive, calls = [];
      var vb0 = document.getElementById('visualizeBtn'), vbMade = !vb0;
      if (!vb0) { vb0 = document.createElement('span'); vb0.id = 'visualizeBtn'; vb0.style.display = 'inline-block'; vb0.style.width = '20px'; vb0.style.height = '20px'; document.body.appendChild(vb0); }
      H.activeVariants = function (c) {
        if (c !== 'V_DATE') return [];
        return [{ id: 'year', label: 'Year', start: 'V_DATE', end: 'V_END' }, { id: 'fy', label: 'Fiscal Year', start: 'V_DATE', end: 'V_END', suggested: true }, { id: 'ym', label: 'Year › Month', start: 'V_DATE', end: 'V_END' }];
      };
      H.chartActive = function (c, id) { calls.push([c, id]); return true; };
      try {
        closeMenu(); rclick(fth('V_DATE')); await sleep(50);
        var a = acts(), ai = a.indexOf('chartActiveList'), ci = a.indexOf('chartByList'), li = a.indexOf('clearPrefs');
        R.info.acts = a;
        R.chk.acItem = ai >= 0 && ci >= 0 && ai === ci + 1 && li === a.length - 1 && ai === li - 1;
        var it = item('chartActiveList');
        R.chk.acTitle = !!it && /every period from V_DATE to V_END \(a blank end runs to today\)/.test(it.getAttribute('title') || '');
        if (it) { it.click(); await sleep(100); }
        var sa = it ? subActs() : [], sl = it ? subLabels() : [];
        R.info.sub = { acts: sa, labels: sl };
        R.chk.acList = sa.join() === 'chartActive-year,chartActive-fy,chartActive-ym' && sl.join('|') === 'Year|Fiscal Year (suggested)|Year › Month';
        var fy = item('chartActive-fy'); if (fy) { fy.click(); await sleep(50); }
        R.info.calls = calls;
        R.chk.acRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', 'fy']]);
        closeMenu();
        rclick(fth('V_NAME')); await sleep(50); var an = acts(); closeMenu();
        R.chk.acNone = an.length > 0 && an.indexOf('chartActiveList') < 0;
      } finally { H.activeVariants = keepV; H.chartActive = keepC; if (vbMade && vb0.parentNode) vb0.parentNode.removeChild(vb0); }
    },
    // (numchart, 2026-11-06) a number or money column's Chart by list: the real one on V_AMOUNT (X axes: a category first,
    // its own Bins, no As is) and none on a text column; then its shape on a stubbed list (main.js headerMenu.chartVariants):
    // last in the column's tools, the categories, each date column a list of its groupings (a third level, As is first),
    // a line, the column's own ranges; one (suggested); each runs Chart this column with that X axis
    mnchart: async function () {
      var H = A(), keepV = H.chartVariants, keepC = H.chartColumn, calls = [];
      var vb0 = document.getElementById('visualizeBtn'), vbMade = !vb0;
      if (!vb0) { vb0 = document.createElement('span'); vb0.id = 'visualizeBtn'; document.body.appendChild(vb0); }
      var vbSt = vb0.getAttribute('style');
      if (!jQuery('#visualizeBtn').is(':visible')) { document.body.appendChild(vb0); vb0.style.display = 'inline-block'; vb0.style.width = '20px'; vb0.style.height = '20px'; }
      try {
        closeMenu(); rclick(fth('V_AMOUNT')); await sleep(50);
        var ra = acts(), ri = ra.indexOf('chartByList'), rl = ra.indexOf('clearPrefs'), rit = item('chartByList');
        if (rit) { rit.click(); await sleep(100); }
        var rsa = rit ? subActs() : [];
        R.info.real = { acts: ra, sub: rsa, labels: rit ? subLabels() : [] };
        R.chk.ncReal = ri >= 0 && ri === rl - 1 && rsa.length > 2 && rsa.indexOf('chartAs-raw') < 0 && rsa.indexOf('chartAs-bin') > 0 && /^chartAs-x\d+$/.test(rsa[0]);
        closeMenu();
        rclick(fth('V_NAME')); await sleep(50); var an = acts(); closeMenu();
        R.chk.ncNotText = an.length > 0 && an.indexOf('chartByList') < 0;
        // a number column named like an id (H_NUM) is no measure: no list - its bins are no date grouping either
        var hg = window.getColumnTypeGlyph ? window.getColumnTypeGlyph('H_NUM') : '', hv = keepV('H_NUM');
        R.info.idNum = { glyph: hg, list: (hv || []).map(function (v) { return v.id; }) };
        R.chk.ncIdNum = hg === '#' && Array.isArray(hv) && hv.length === 0;
        H.chartVariants = function (c) {
          if (c !== 'V_AMOUNT') return keepV(c);
          return [
            { id: 'x:V_STATUS', act: 'x0', token: 'V_STATUS', label: 'V_STATUS', kind: 'cat', measure: true, word: 'total', suggested: true },
            { id: 'x:V_NAME', act: 'x1', token: 'V_NAME', label: 'V_NAME', kind: 'cat', measure: true, word: 'total' },
            { id: 'x:V_DATE', act: 'd0', token: 'V_DATE', label: 'V_DATE', kind: 'date', measure: true, word: 'total', periods: [
              { id: 'x:V_DATE', act: 'd0raw', token: 'V_DATE', label: 'As is', ex: '' },
              { id: 'x:V_DATE:fy', act: 'd0fy', token: 'V_DATE:fy', label: 'Fiscal Year', ex: 'FY25' }] },
            { id: 'bin', act: 'bin', token: 'V_AMOUNT:bin', label: 'Bins', ex: 'auto', kind: 'bins', measure: true, word: 'total' },
            { id: 'binlog', act: 'binlog', token: 'V_AMOUNT:binlog', label: 'Order of Magnitude', ex: '10-99', kind: 'bins', measure: true, word: 'total' }];
        };
        H.chartColumn = function (c, s) { calls.push([c, s === undefined ? null : s]); return true; };
        closeMenu(); rclick(fth('V_AMOUNT')); await sleep(50);
        var a = acts(), ci = a.indexOf('chartByList'), li = a.indexOf('clearPrefs');
        R.info.acts = a;
        R.chk.ncItem = ci >= 0 && li === a.length - 1 && ci === li - 1;
        var it = item('chartByList');
        R.chk.ncTitle = !!it && /the total of this column by the column you pick/.test(it.getAttribute('title') || '');
        if (it) { it.click(); await sleep(100); }
        var sp = subPanel(), sa = it ? subActs() : [], sl = it ? subLabels() : [];
        R.info.sub = { acts: sa, labels: sl };
        R.chk.ncList = sa.join() === 'chartAs-x0,chartAs-x1,chartAs-d0,chartAs-bin,chartAs-binlog' && sl[1] === 'V_NAME' && sl[2] === 'V_DATE' && sl[3] === 'Bins';
        var kids = sp ? Array.prototype.slice.call(sp.querySelectorAll('.pnb-hm-item, .pnb-hm-sep')) : [];
        var seps = kids.map(function (k) { return k.classList.contains('pnb-hm-sep') ? '-' : k.getAttribute('data-act'); }).join();
        R.info.seps = seps;
        R.chk.ncSep = seps === 'chartAs-x0,chartAs-x1,chartAs-d0,-,chartAs-bin,chartAs-binlog';
        R.chk.ncSuggest = sl[0] === 'V_STATUS (suggested)' && sl.filter(function (l) { return / \(suggested\)$/.test(l); }).length === 1;
        var d0 = item('chartAs-d0');
        R.chk.ncDateTitle = !!d0 && /^The total of V_AMOUNT by V_DATE, grouped the way you pick$/.test(d0.getAttribute('title') || '');
        if (d0) { d0.click(); await sleep(150); }
        var da = subActs(), dl = subLabels();
        R.info.dates = { acts: da, labels: dl };
        R.chk.ncDates = da.join() === 'chartAs-d0raw,chartAs-d0fy' && dl[0] === 'As is' && dl[1] === 'Fiscal Year';
        var fy = item('chartAs-d0fy'); if (fy) { fy.click(); await sleep(50); }
        closeMenu(); rclick(fth('V_AMOUNT')); await sleep(50);
        if (sub('chartByList')) { await sleep(100); var x0 = item('chartAs-x0'); if (x0) { x0.click(); await sleep(50); } }
        closeMenu(); rclick(fth('V_AMOUNT')); await sleep(50);
        if (sub('chartByList')) { await sleep(100); var bn = item('chartAs-bin'); if (bn) { bn.click(); await sleep(50); } }
        R.info.calls = calls;
        R.chk.ncRuns = JSON.stringify(calls) === JSON.stringify([['V_AMOUNT', 'x:V_DATE:fy'], ['V_AMOUNT', 'x:V_STATUS'], ['V_AMOUNT', 'bin']]);
        closeMenu();
      } finally {
        H.chartVariants = keepV; H.chartColumn = keepC;
        if (vbMade && vb0.parentNode) vb0.parentNode.removeChild(vb0);
        else if (vbSt === null) vb0.removeAttribute('style'); else vb0.setAttribute('style', vbSt);
      }
    },
    // (2026-11-06, wcagser; WCAG 2.1.1 / 1.3.1 / 4.1.2) Filter by value's tabs by keyboard (Left / Right wrapping, Home / End
    // move AND switch, the panel following); Column stats' lines reached by the arrow keys, each named "Label: value" -
    // a number column's, a toggle's and a Notes column's (those two have no other item: the focus must still go in)
    mwcag: async function () {
      function panelEl() { return document.getElementById('pnbHeadPanel'); }
      function key(k) { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
      function tabsNow() { var p = panelEl(); return p ? Array.prototype.slice.call(p.querySelectorAll('.pnb-hp-mode')) : []; }
      function tabState() {
        var p = panelEl(), f = p && p.querySelector('[data-hp="find"]'), l = p && p.querySelector('[data-hp="list"]');
        var sel = tabsNow().filter(function (b) { return b.getAttribute('aria-selected') === 'true'; });
        var rows = p ? Array.prototype.map.call(p.querySelectorAll('.pnb-hp-row .pnb-hp-v'), function (v) { return v.textContent; }) : [];
        return { sel: sel.length === 1 ? sel[0].getAttribute('data-hp') : null, focus: document.activeElement && document.activeElement.getAttribute('data-hp'),
          roving: tabsNow().map(function (b) { return b.tabIndex; }).join(), find: f ? f.style.display !== 'none' : null, label: l ? l.getAttribute('aria-label') : null,
          rows: rows.length, ranges: rows.length > 0 && rows.every(function (v) { return v.indexOf('$') >= 0; }) && rows.length <= 9 };
      }
      function isValues(s) { return s.sel === 'mode-values' && s.focus === 'mode-values' && s.roving === '0,-1' && s.find === true && s.label === 'Values' && s.rows > 20; }
      function isRanges(s) { return s.sel === 'mode-ranges' && s.focus === 'mode-ranges' && s.roving === '-1,0' && s.find === false && s.label === 'Ranges' && s.ranges; }
      closeMenu();
      rclick(fth('V_AMOUNT'));
      if (item('filter')) item('filter').click();
      await sleep(300);
      var p = panelEl(), tl = p && p.querySelector('.pnb-hp-modes'), tabs = tabsNow(), lst = p && p.querySelector('[data-hp="list"]');
      R.chk.wtAria = !!tl && tl.getAttribute('role') === 'tablist' && tabs.length === 2 && !!lst && !!lst.id
        && tabs.every(function (b) { return b.getAttribute('role') === 'tab' && /^(true|false)$/.test(b.getAttribute('aria-selected') || '') && b.getAttribute('aria-controls') === lst.id; })
        && document.getElementById(lst.id) === lst;
      var s0 = tabState();
      R.info.tabs0 = s0;
      // it opens on Ranges (a long list of amounts), its tab focused: Right wraps to... Values is first, Ranges last
      key('ArrowRight'); await sleep(50);
      var s1 = tabState();
      key('ArrowLeft'); await sleep(50);
      var s2 = tabState();
      key('Home'); await sleep(50);
      var s3 = tabState();
      key('End'); await sleep(50);
      var s4 = tabState();
      key('ArrowLeft'); await sleep(50);
      var s5 = tabState();
      R.info.tabs = [s1, s2, s3, s4, s5];
      R.chk.wtRight = isRanges(s0) && isValues(s1);      // Right from the last tab: wraps to the first, its panel shown
      R.chk.wtLeft = isRanges(s2) && isValues(s5);       // Left from the first: wraps to the last; Left from the last: the one before
      R.chk.wtHomeEnd = isValues(s3) && isRanges(s4);
      // (2026-11-06, wcagsweep) a modified arrow stays the browser's (Alt+Left / Right = Back / Forward): no switch, no move, not prevented
      var mt = document.activeElement, mev = new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true });
      if (mt) mt.dispatchEvent(mev);
      await sleep(50);
      var s6 = tabState();
      R.chk.wtModKey = isValues(s5) && !!mt && !mev.defaultPrevented && isValues(s6) && document.activeElement === mt;
      R.info.modKey = { s6: s6, prevented: mev.defaultPrevented };
      key('Escape'); await sleep(100);
      closeMenu();
      // Column stats by keyboard: the menu from the heading, Column stats entered with Right, every line walked with Down
      function walk(col) {
        closeMenu();
        var th = fth(col);
        if (!th.hasAttribute('tabindex')) th.setAttribute('tabindex', '0');
        th.focus();
        rclick(th, true);
        var st = item('stats'), out = { entered: false, lines: [], visited: [], named: true };
        if (!st) return out;
        st.focus();
        key('ArrowRight');
        var sp = subPanel();
        if (!sp) return out;
        var ae = document.activeElement;
        out.entered = !!ae && sp.contains(ae) && ae !== sp;
        out.firstIsLine = !!ae && ae.classList.contains('pnb-hm-info');
        var lines = Array.prototype.slice.call(sp.querySelectorAll('.pnb-hm-info'));
        out.lines = lines.map(function (d) { return d.querySelector('.pnb-hm-info-k').textContent + ': ' + d.querySelector('.pnb-hm-info-v').textContent; });
        var seen = [];
        for (var k = 0; k < 40 && out.entered; k++) {
          var a = document.activeElement;
          if (a && a.classList.contains('pnb-hm-info') && seen.indexOf(a) < 0) seen.push(a);
          key('ArrowDown');
        }
        out.visited = seen.map(function (d) { return d.getAttribute('aria-label'); });
        out.named = lines.length > 0 && lines.every(function (d) {
          var nm = d.getAttribute('aria-label') || '', kk = d.querySelector('.pnb-hm-info-k').textContent, vv = d.querySelector('.pnb-hm-info-v').textContent;
          return d.getAttribute('role') === 'menuitem' && nm.indexOf(kk) === 0 && nm.indexOf(vv) > kk.length;
        });
        out.all = lines.length > 0 && seen.length === lines.length;
        return out;
      }
      var wN = walk('V_AMOUNT');
      R.chk.wsNum = wN.entered && wN.all && wN.named && wN.lines.some(function (l) { return /^Total: /.test(l); });
      closeMenu();
      var P = window.Penumbra, keepF = P.journalFriendlyCol, keepV = P.journalSearchColumnValue, wT, wD, enterOk = false, escOk = false;
      P.journalFriendlyCol = function (c) { return c === 'V_STATUS' ? 'Done' : (c === 'V_DATE' ? 'Notes' : (keepF ? keepF(c) : null)); };
      P.journalSearchColumnValue = function (m, up) {
        var i = parseInt(String(m.get('V_ID')).slice(3), 10) - 1001;
        if (up === 'V_STATUS') return { kind: 'toggle', on: i % 3 === 0 };
        if (up === 'V_DATE') return { kind: 'notes', count: i % 4 === 0 ? 1 + (i % 3) : 0 };
        return keepV ? keepV(m, up) : null;
      };
      try {
        wT = walk('V_STATUS');
        R.chk.wsToggle = wT.entered && wT.firstIsLine && wT.all && wT.named && wT.lines.length === 2 && /^Checked: /.test(wT.lines[0]);
        closeMenu();
        wD = walk('V_DATE');
        R.chk.wsNotes = wD.entered && wD.firstIsLine && wD.all && wD.named && wD.lines.length === 3 && /^Rows with notes: /.test(wD.lines[0]);
        // Enter and Space on a line: nothing happens (the menu stays, the focus too, no filter); Escape: closed, the heading focused
        closeMenu();
        var th = fth('V_STATUS');
        th.focus(); rclick(th, true);
        if (item('stats')) { item('stats').focus(); key('ArrowRight'); }
        var ln = document.activeElement, sv = searchVal();
        var onLine = !!ln && ln.classList.contains('pnb-hm-info');
        key('Enter'); await sleep(100);
        key(' '); await sleep(100);
        enterOk = onLine && !!menu() && document.activeElement === ln && searchVal() === sv;
        key('Escape'); await sleep(50);
        escOk = onLine && !menu() && !subPanel() && document.activeElement === th;
      } finally { P.journalFriendlyCol = keepF; P.journalSearchColumnValue = keepV; }
      R.chk.wsEnter = enterOk;
      R.chk.wsEsc = escOk;
      R.info.walks = { num: wN, toggle: wT, notes: wD };
      // (2026-11-06, wcagsweep) Most common's items are named "<value>, <count> rows" (not the value and count run together)
      closeMenu();
      rclick(fth('V_STATUS')); sub('stats');
      var tops = subPanel() ? Array.prototype.slice.call(subPanel().querySelectorAll('.pnb-hm-item[data-act^="stats-top-"]')) : [];
      R.info.topNames = tops.map(function (t) { return t.getAttribute('aria-label'); });
      R.chk.wsTopName = tops.length > 0 && tops.every(function (t) {
        var nm = t.getAttribute('aria-label') || '', lb = t.querySelector('.pnb-hm-label').textContent, nt = t.querySelector('.pnb-hm-note').textContent;
        return /^.+, [\d,]+ rows?$/.test(nm) && nm === lb + ', ' + nt + (nt === '1' ? ' row' : ' rows');
      });
      // a guard (holds on live): the lines keep their look - not an item's class, padding or pointer
      closeMenu();
      rclick(fth('V_NAME')); sub('stats');
      var li = subPanel() && subPanel().querySelector('.pnb-hm-info'), cs = li ? getComputedStyle(li) : null;
      R.chk.wsLook = !!li && !li.classList.contains('pnb-hm-item') && cs.paddingLeft === '28px' && cs.paddingTop === '2px' && cs.cursor !== 'pointer' && cs.minHeight !== '24px';
      R.info.look = cs ? { pl: cs.paddingLeft, pt: cs.paddingTop, cur: cs.cursor, mh: cs.minHeight } : null;
      closeMenu();
    },
    // (2026-12-06, menumark; the user: "ok, now mark the right-click menus too") the flat table's menus: a heading (text, a
    // date, a number, a nested-table column, '#'), a cell (a nested table's too), a summary row's cell, a selection of cells,
    // the page's own items while the report's saved view is a grouping
    muhid: async function () {
      var l = A().layout(), H = A(), keep = { av: H.activeVariants, pv: H.pivotActiveVariants, nc: H.nestedCopyFields, gd: window._reportDefaultGroup };
      l.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; });
      A().applyLayout(l);
      await sleep(500);
      if (typeof H.sumPick === 'function') { H.sumPick('V_AMOUNT', 'sum'); await sleep(900); }
      if (!(window.Penumbra && window.Penumbra.cellSel)) {
        var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'penumbra_cellsel.css'; document.head.appendChild(lk);
        var sc = document.createElement('script'); sc.src = 'penumbra_cellsel.js'; document.body.appendChild(sc);
      }
      await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 8000);
      var CS = window.Penumbra.cellSel, CM = window.Penumbra.colMenu, K = uhKit(R), sbr = document.getElementById('sbGroupRestoreDefault'), made = !sbr;
      if (made) { sbr = document.createElement('button'); sbr.id = 'sbGroupRestoreDefault'; sbr.style.display = 'none'; document.body.appendChild(sbr); }
      function td(col) { return document.querySelector('#resultsTable > tbody > tr:nth-child(3) > td[data-column="' + fth(col).getAttribute('data-column') + '"]'); }
      function on(el) { return function () { rclick(el); }; }
      // the report's start/end pair (one date column here), where the page shows the builders, as main.js offers them
      H.activeVariants = function (c) { return (c === 'V_DATE' && jQuery('#visualizeBtn').is(':visible')) ? [{ id: 'fy', label: 'Fiscal Year', start: 'V_DATE', end: 'V_END' }] : []; };
      H.pivotActiveVariants = function (c) { return (c === 'V_DATE' && jQuery('#pivotBtn').is(':visible')) ? [{ id: 'fy', label: 'Fiscal Year', start: 'V_DATE', end: 'V_END' }] : []; };
      // a nested column only Group by names (Copy reads the rows the filter keeps)
      H.nestedCopyFields = function () { var f = keep.nc.apply(H, arguments); return f ? f.slice(0, -1) : f; };
      K.thin(12);
      try {
        await K.place('text', on(fth('V_STATUS')));
        await K.place('date', on(fth('V_DATE')));
        await K.place('number', on(fth('V_AMOUNT')));
        await K.place('nested', on(fth('H_JSON')));
        await K.place('num', on(document.querySelector('#tableHeader th[data-column="#"]')));
        await K.place('cell', on(td('V_STATUS')));
        await K.place('nestedCell', on(td('H_JSON')));
        await K.place('sum', on(document.querySelector('#resultsTable tfoot tr.total-row-data td[data-sum-col="V_AMOUNT"]')));
        CS.clear(); CS.activate(td('V_AMOUNT')); await sleep(30);
        (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: ' ', ctrlKey: true, bubbles: true, cancelable: true })); await sleep(80);
        R.info.sel = CS.count();
        await K.place('selection', on(td('V_AMOUNT')));
        CS.clear();
        window._reportDefaultGroup = { groupBy: 'H_GROUP' };   // the report opens grouped: back to it from the flat table
        await K.place('page', function () { CM.openItems('Page', CM.groupViewItems(), 300, 200, {}); });
        await K.place('back', on(fth('V_ID')));
      } finally {
        H.activeVariants = keep.av; H.pivotActiveVariants = keep.pv; H.nestedCopyFields = keep.nc; window._reportDefaultGroup = keep.gd; K.restore();
        if (made) { sbr.parentNode.removeChild(sbr); }
      }
      K.tally({
        columns: ['text:hide', 'text:move', 'text:move>move-swap>swap-0', 'text:show>showAll', 'num:hide', 'num:show', 'cell:hide', 'nestedCell:hide'],
        calc: ['text:calc', 'text:calc>calc-left', 'cell:calc'],
        opts: ['text:options', 'cell:clickFilter', 'cell:options', 'sum:sum-sum', 'sum:options'],
        grouping: ['text:groupBy', 'text:groupCustom', 'date:groupByList', 'date:groupByList>groupAs-fy', 'number:groupByList>groupAs-bin', 'nested:nestcol-0>groupBy-0',
                   'nested:nestcol-2', 'nested:nestcol-2>groupBy-2', 'cell:groupBy', 'nestedCell:nestcol-0>groupBy-0', 'page:restoreDefault', 'back:restoreDefault'],
        clipboard: ['text:copy', 'text:copy>copy-comma', 'cell:copy>copy-other', 'nested:nestcol-0>nestcopy-0', 'nested:nestcol-0>nestcopy-0>nestcopy-0-comma', 'nestedCell:nestcol-0>nestcopy-0'],
        viz: ['date:chartByList', 'date:chartByList>chartAs-raw', 'date:chartActiveList>chartActive-fy', 'number:chartByList>chartAs-d0>chartAs-d0fy'],
        pivot: ['date:pivotActiveList', 'date:pivotActiveList>pivotActive-fy']
      });
    },
    // ...and the grouped view's: a column's heading and cell, a group's band (and one a level below), the page's own items
    // (penumbra_wsmenu.js lists groupViewItems), then the List layout's list, band and page
    gguhid: async function () {
      var CM = window.Penumbra.colMenu, sbr = document.getElementById('sbGroupRestoreDefault'), made = !sbr, gd = window._reportDefaultGroup, pd = window._reportDefaultPivot, spr = null;
      await chooseIn(bandEl('North'), 'gAdd', 'gadd:V_STATUS');
      await until(function () { return levelsNow() === 'H_GROUP,V_STATUS'; }, 10000);
      $('#expandAllGroups').trigger('click'); await sleep(500);
      if (made) { sbr = document.createElement('button'); sbr.id = 'sbGroupRestoreDefault'; sbr.style.display = 'none'; document.body.appendChild(sbr); }
      window._reportDefaultGroup = { groupBy: 'H_GROUP' };   // the report opens grouped by one level: its Restore default
      var K = uhKit(R);
      function inner() { return gw('North').querySelector('.group-wrapper > .group-header'); }
      function th() { return gw('North').querySelector('thead th[data-colname="V_DATE"]'); }
      function td() { return gw('North').querySelector('tbody td[data-column="' + th().getAttribute('data-column') + '"]'); }
      K.thin(3);
      try {
        await K.place('head', function () { rclick(th()); });
        await K.place('cell', function () { rclick(td()); });
        await K.place('band', function () { rclick(bandEl('North')); });
        await K.place('level2', function () { rclick(inner()); });
        await K.place('page', function () { CM.openItems('Page', CM.groupViewItems(), 300, 200, {}); });
        // (2026-12-07, marksweep) the same band while the report's saved view is a PIVOT: Restore default pivot view stays for a viewer
        // without Grouping, as on a column's heading (the band had it with the grouping tools alone)
        window._reportDefaultGroup = null; window._reportDefaultPivot = { rows: ['H_GROUP'] };
        if (!document.getElementById('sbPivotRestoreDefault')) { spr = document.createElement('button'); spr.id = 'sbPivotRestoreDefault'; spr.style.display = 'none'; document.body.appendChild(spr); }
        await K.place('headPv', function () { rclick(th()); });
        await K.place('bandPv', function () { rclick(bandEl('North')); });
        await K.place('level2Pv', function () { rclick(inner()); });
        function bandNow() { return K.walk(function () { rclick(bandEl('North')); }).map(function (x) { return x.p; }); }
        function backs(a) { return a.filter(function (p) { return p === 'restoreDefault'; }).length; }
        K.as('viewer', 'grouping'); var bp = bandNow();
        K.as('viewer', null); var bw = bandNow();
        R.info.bandPv = [bp, bw]; R.chk.bandPivotBack = backs(bp) === 1 && bp.indexOf('gUngroup') < 0 && backs(bw) === 1 && bw.indexOf('gUngroup') >= 0;
        window._reportDefaultPivot = pd; window._reportDefaultGroup = { groupBy: 'H_GROUP' };
        K.as('editor', null);
        await choose(bandEl('South'), 'gList');
        await until(glOn, 5000); await sleep(400);
        R.info.list = glOn();
        await K.place('listRow', function () { rclick(listRow('East')); });
        await K.place('listPage', function () { CM.openItems('Page', CM.groupViewItems(), 300, 200, {}); });
      } finally { K.restore(); window._reportDefaultGroup = gd; window._reportDefaultPivot = pd; if (made) { sbr.parentNode.removeChild(sbr); } if (spr) { spr.parentNode.removeChild(spr); } }
      K.tally({
        columns: ['head:hide', 'head:move', 'cell:hide'], calc: ['head:calc'], opts: ['head:options'], clipboard: ['head:copy>copy-comma'],
        grouping: ['head:groupByList>groupAs-fy', 'head:gSort', 'head:gConfigure', 'head:restoreDefault', 'head:ungroup', 'cell:ungroup',
                   'band:gBy', 'band:gAdd', 'band:gSort', 'band:gConfigure', 'band:restoreDefault', 'band:gUngroup',
                   'level2:gBy', 'level2:gRemoveLevel', 'level2:gUngroup', 'page:gSort', 'page:gConfigure', 'page:restoreDefault', 'page:ungroup',
                   'listRow:gBy', 'listRow:gUngroup', 'listPage:gConfigure', 'listPage:ungroup', 'bandPv:gUngroup'],
        viz: ['head:chartByList'], pivot: ['headPv:restoreDefault', 'bandPv:restoreDefault', 'level2Pv:restoreDefault']
      });
    },
    // (2026-12-06, presetgate; the user, of the presets an author shared with the report: "Hide them all") the Presets list on a
    // flat report's own table: a viewer with Pivot / Crosstab off, Grouping off and both off, an editor with the boxes unticked
    mpre: async function () {
      var K = preKit(R), v, w, e;
      function td() { return document.querySelector('#resultsTable > tbody > tr:nth-child(3) > td[data-column="' + fth('V_STATUS').getAttribute('data-column') + '"]'); }
      function onHead() { rclick(fth('V_STATUS')); }
      function onCell() { rclick(td()); }
      K.thin(12);
      try {
        v = await K.viewer('flat', onHead); w = await K.viewer('flat', onCell);
        R.chk.bothOn = v.on && w.on;
        R.chk.pivotOff = v.pivot && w.pivot;
        R.chk.groupingOff = v.grouping && w.grouping;
        R.chk.bothOff = v.rest && w.rest;
        // only pivots saved, Pivot off: the entry is there until the server has answered, its list says so, and then it goes
        K.own(true, false); K.server = K.PV; K.as('viewer', 'pivot'); K.fresh();
        v = await K.look(onHead); w = await K.look(onHead); closeMenu();
        R.chk.noneOfIt = v.entry && v.rows.join(' ') === 'presetsNone' && v.label.presetsNone === 'No saved grouping presets' &&
          v.why.presetsNone === 'Save one with the Presets chip of the grouping dialog' && v.asked === 1 && w.menu && !w.entry;
        R.info.noneOfIt = [v, w];
        // an editor with both boxes unticked: the whole list, its shared presets asked for, all of it marked, the entry too
        K.own(true, true); K.server = K.PV.concat(K.GR); K.as('editor', 'rest'); K.fresh();
        e = await K.look(onHead); closeMenu();
        R.chk.editorBoth = e.rows.join(' ') === K.WANT.flat.on[0] && e.asked === 1 && e.mark && e.marks.join(' ') === 'preset-pivot-0 preset-pivot-shared-0 preset-group-0 preset-group-shared-0';
        R.info.editorBoth = e;
        // ...a shared one still named so to a screen reader
        R.chk.sharedName = e.name['preset-pivot-shared-0'] === 'Team pivot, shared (hidden from viewers)' && e.name['preset-pivot-0'] === 'My pivot (hidden from viewers)';
        await K.warm();
        await K.place('head', onHead);
        await K.place('cell', onCell);
      } finally { K.restore(); }
      K.tally({
        pivot: ['head:presets>preset-pivot-0', 'head:presets>preset-pivot-shared-0', 'cell:presets>preset-pivot-0'],
        grouping: ['head:presets>preset-group-0', 'head:presets>preset-group-shared-0', 'cell:presets>preset-group-0'],
        rest: ['head:presets', 'head:presets>preset-pivot-0', 'head:presets>preset-group-shared-0', 'cell:presets']
      });
    },
    // ...and in the report's own grouped view (a band, a heading, a cell): no Flat table for a viewer kept from grouping, Restore
    // the report's default view for everyone
    ggpre: async function () {
      var K = preKit(R), v, e, h0;
      function band() { rclick(bandEl('North')); }
      function head() { rclick(gth('V_STATUS')); }
      function cell() { var h = gw('North').querySelector('thead th[data-colname="V_STATUS"]'); rclick(gw('North').querySelector('tbody td[data-column="' + h.getAttribute('data-column') + '"]')); }
      R.info.def = JSON.stringify(window._reportDefaultGroup || null);
      try {
        v = await K.viewer('group', band);
        R.chk.bothOn = v.on; R.chk.pivotOff = v.pivot; R.chk.groupingOff = v.grouping; R.chk.bothOff = v.rest;
        // only pivots saved, Pivot off: the row that says so names the kind that is open
        K.own(true, false); K.server = K.PV; K.as('viewer', 'pivot'); K.fresh();
        v = await K.look(band); closeMenu();
        R.chk.noneOfIt = v.rows.join(' ') === 'presetsNone - presetsFlat presetsRestore' && v.label.presetsNone === 'No saved grouping presets' && v.why.presetsNone === 'Save one with the Presets chip of the grouping dialog';
        // ...and with both on and nothing saved, both, as ever
        K.own(false, false); K.server = []; K.as('viewer', null); K.fresh();
        e = await K.look(band); closeMenu();
        R.chk.noneAtAll = e.rows.join(' ') === 'presetsNone - presetsFlat presetsRestore' && e.label.presetsNone === 'No saved presets' && e.why.presetsNone === 'Save one with the Presets chip of the pivot or grouping dialog';
        R.info.none = [v, e];
        // an editor with both boxes unticked: viewers keep the entry (Restore), so it is plain; the rest of the list is marked
        K.own(true, true); K.server = K.PV.concat(K.GR); K.as('editor', 'rest'); K.fresh();
        e = await K.look(band); closeMenu();
        R.chk.editorBoth = e.rows.join(' ') === K.WANT.group.on[0] && e.asked === 1 && e.mark === false && e.marks.join(' ') === 'preset-pivot-0 preset-pivot-shared-0 preset-group-0 preset-group-shared-0 presetsFlat';
        R.info.editorBoth = e;
        // a viewer with both options off, in another grouping than the report's: the one row brings the report's back
        K.as('editor', null);
        await oneClick('V_STATUS', 3);
        K.as('viewer', 'rest'); K.fresh();
        v = await K.look(band0); h0 = A().groupingColumn();
        e = K.pick('presetsRestore');
        await groupedBy('H_GROUP', null); await sleep(400);
        R.chk.restore = h0 === 'V_STATUS' && v.rows.join(' ') === 'presetsRestore' && e === true && grouped() && A().groupingColumn() === 'H_GROUP' && K.asked === 0;
        R.info.restore = [h0, v.rows, e, A().groupingColumn(), K.asked];
        K.as('editor', null);
        if (A().groupingColumn() !== 'H_GROUP') { await oneClick('H_GROUP', null); }   // (it did not: the places below still need that view)
        await K.warm(); K.thin(3);
        await K.place('band', band);
        await K.place('head', head);
        await K.place('cell', cell);
      } finally { K.restore(); }
      function band0() { rclick(tops()[0].querySelector(':scope > .group-header')); }
      K.tally({
        pivot: ['band:presets>preset-pivot-0', 'head:presets>preset-pivot-shared-0', 'cell:presets>preset-pivot-0'],
        grouping: ['band:presets>preset-group-0', 'band:presets>presetsFlat', 'head:presets>preset-group-shared-0', 'head:presets>presetsFlat', 'cell:presets>presetsFlat'],
        rest: ['band:presets>preset-pivot-0', 'band:presets>preset-group-0', 'band:presets>presetsFlat']
      });
    },
    // (2026-12-12, dupclick) Column stats' Duplicates line filters to the rows sharing a value, every copy kept
    mdup: async function () {
      var rows = window.__rowsFixture;
      function shown() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) { return !tr.classList.contains('search-hidden'); }).map(function (tr) { return rows[parseInt(tr.cells[0].textContent, 10) - 1]; }); }
      function search(t) { var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', t); document.getElementById('reportSnippetOutput').appendChild(a); $(a).trigger('click'); a.remove(); }
      function want(of) { var c = {}; of.forEach(function (r) { c[r.V_NAME] = (c[r.V_NAME] || 0) + 1; }); return of.filter(function (r) { return c[r.V_NAME] > 1; }); }
      function same(a, b) { return a.length === b.length && a.every(function (r, i) { return r === b[i]; }); }
      rclick(fth('V_NAME')); sub('stats');
      var it = item('stats-dup');
      R.chk.dupLine = !!it && it.querySelector('.pnb-hm-note').textContent === '10 (20 rows share 10 values)' && it.getAttribute('aria-label') === 'Duplicates: 10 (20 rows share 10 values)';
      R.info.line = it && it.outerHTML;
      if (it) it.click();
      await sleep(900);
      var got = shown();
      R.chk.dupFilters = !menu() && got.length === 20 && same(got, want(rows));
      R.info.filters = { n: got.length, search: searchVal() };
      // on the filtered rows the line still says the same, and runs to the same rows
      rclick(fth('V_NAME')); sub('stats'); it = item('stats-dup');
      if (it) it.click();
      await sleep(900);
      R.chk.dupAgain = !!it && same(shown(), want(rows)) && searchVal().split('V_NAME').length === 2;
      // beside another condition: counted over the rows it keeps, which stay the ones filtered
      search('# 1-13'); await sleep(900);
      var base = shown();
      rclick(fth('V_NAME')); sub('stats'); it = item('stats-dup');
      var n2 = it && it.querySelector('.pnb-hm-note').textContent;
      if (it) it.click();
      await sleep(900);
      R.chk.dupBeside = base.length === 13 && n2 === '3 (6 rows share 3 values)' && same(shown(), want(base)) && searchVal().indexOf('# 1-13') >= 0;
      R.info.beside = { base: base.length, note: n2, n: shown().length, search: searchVal() };
      search(''); await sleep(900);
      // nothing repeats: a line to read
      rclick(fth('V_ID')); sub('stats');
      R.chk.dupNone = !!subPanel() && !item('stats-dup') && infoMap()['Duplicates'] === 'none';
      closeMenu();
      // an "or" in the box goes in parentheses beside it: the rows it keeps, then those of them sharing a value
      search('# 1-13 or V_NAME = "50%"'); await sleep(900);
      var before = searchVal(), orBase = shown();
      rclick(fth('V_NAME')); sub('stats'); it = item('stats-dup');
      if (it) it.click();
      await sleep(900);
      R.chk.dupOr = !!it && orBase.length === 14 && want(orBase).length === 8 && same(shown(), want(orBase)) && searchVal().indexOf('(' + before + ')') > 0;
      R.info.or = [orBase.length, shown().length, searchVal()];
    },
    // (2026-12-12, copies) COLUMN:copies typed in the filter box: every view counts the rows the other conditions keep
    mcopies: async function () {
      var rows = window.__rowsFixture, K = copiesKit();
      async function same(name, q, want) {
        K.search(q); await sleep(900);
        var got = K.flat();
        R.chk[name] = got.length === want.length && got.every(function (r, i) { return r === want[i]; });
        R.info[name] = { q: searchVal(), got: got.length, want: want.length, counted: K.count(q) };
        R.chk.copiesPreview = R.chk.copiesPreview !== false && K.count(q) === want.length;
      }
      await same('copiesDup', 'V_NAME:copies > 1', K.want(rows, function (n) { return n > 1; }));
      await same('copiesOnce', 'V_NAME:copies = 1', K.want(rows, function (n) { return n === 1; }));
      var g = rows[0].H_GROUP, base = rows.filter(function (r) { return r.H_GROUP === g; });
      await same('copiesKept', 'H_GROUP = "' + g + '" and V_NAME:copies = 1', K.want(base, function (n) { return n === 1; }));
      await same('copiesNumber', '# < 14 and V_NAME:copies > 1', K.want(rows.slice(0, 13), function (n) { return n > 1; }));
      var all = K.want(rows, function (n) { return n > 1; });
      await same('copiesOr', 'V_NAME:copies > 1 or V_ID = ' + rows[200].V_ID, rows.filter(function (r, i) { return all.indexOf(r) >= 0 || i === 200; }));
      // the action behind Column stats and the command palette: beside an "or", in parentheses
      K.search('V_NAME = "Smith, Jo" or V_NAME = "50%"'); await sleep(900);
      var ran = !!A().filterDuplicates && A().filterDuplicates('V_NAME'); await sleep(900);
      R.chk.copiesAct = ran === true && searchVal() === '(V_NAME = "Smith, Jo" or V_NAME = "50%") and V_NAME:copies > 1' && K.flat().length === 4;
      R.info.act = { ran: ran, box: searchVal(), n: K.flat().length };
      // Column stats under a copies condition: the line is only read (its click would change the rows the condition counts)
      K.search('V_NAME:copies > 1'); await sleep(900);
      rclick(fth('V_NAME')); sub('stats');
      R.chk.copiesStatsRead = !item('stats-dup') && infoMap()['Duplicates'] === '11 (22 rows share 11 values)'; closeMenu();
      // ...and capitals are no second value, as the filter reads them: V_NAME's fixture holds "Solo 20" and "SOLO 20" here
      K.search(''); await sleep(900);
      rclick(fth('V_NAME')); sub('stats'); var fi = item('stats-dup'), ft = infoMap()['Duplicates']; if (fi) fi.click(); await sleep(900);
      R.info.fold = { line: ft, n: K.flat().length };
      R.chk.copiesStatsFold = ft === '11 (22 rows share 11 values)' && K.flat().length === 22;
    },
    // (2026-12-12, statclick) each fact a filter can show: the line's figure, the rows after its click, every other condition kept
    mstat: async function () { await statRun('flat'); },
    gstat: async function () { await statRun('grouped'); },
    mstatcalc: async function () {
      // a calculated column is a column: its blanks and its values
      await choose(fth('V_NAME'), 'calc-right');
      document.getElementById('pnbCalcName').value = 'CX';
      var fx = document.getElementById('pnbCalcFormula'); fx.value = 'IF({V_STATUS} = "Open", "", {V_STATUS})';
      ['input', 'change'].forEach(function (ty) { fx.dispatchEvent(new Event(ty, { bubbles: true })); });
      document.getElementById('pnbCalcGo').click();
      await until(function () { return !!fth('CX'); }, 20000); await sleep(1200);
      var rows = window.__rowsFixture, K = copiesKit(), open = rows.filter(function (r) { return r.V_STATUS === 'Open'; }).length;
      rclick(fth('CX')); sub('stats');
      var inf = infoMap(), it = item('stats-empty'); if (it) it.click(); await sleep(900);
      R.info.calc = { inf: inf, n: K.flat().length, open: open, box: searchVal() };
      R.chk.statCalc = !!it && open > 0 && inf['Empty'] === String(open) && K.flat().length === open && K.flat().every(function (r) { return r.V_STATUS === 'Open'; });
    },
    // ...as the page loads (?search=): the rows hidden from the start
    mcopyload: async function () {
      var rows = window.__rowsFixture, K = copiesKit(), got = K.flat(), want = K.want(rows, function (n) { return n > 1; });
      R.chk.copiesLoad = searchVal() === 'V_NAME:copies > 1' && got.length === 20 && got.every(function (r, i) { return r === want[i]; }) && (window.__COPIES_FIRST || 20) === 20;
      R.info.load = { box: searchVal(), got: got.length };
    },
    // ...in the grouped view: over the report's rows, not group by group
    gcopies: async function () {
      var rows = window.__rowsFixture, K = copiesKit();
      function ids() { return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.querySelector('td') && !(tr.closest('.group-wrapper') || tr).classList.contains('search-hidden'); }).length; }
      var cut = {}; rows.slice(0, 20).forEach(function (r) { cut[r.H_GROUP] = 1; });
      K.search('V_NAME:copies > 1'); await sleep(1200);
      var n1 = ids(), g1 = topKeys().length;
      K.search('# < 14 and V_NAME:copies > 1'); await sleep(1200);
      var n2 = ids();
      R.info.grouped = { dup: n1, groups: g1, want: Object.keys(cut).length, beside: n2, counted: K.count('V_NAME:copies > 1') };
      R.chk.copiesGrouped = n1 === 20 && g1 === Object.keys(cut).length && n2 === 6 && K.count('V_NAME:copies > 1') === 20;
      // a condition on the groups' summary takes whole groups after the copies are counted: the line is only read then
      snipAction('trigger', 'group_by|H_GROUP|H_AMT|sum');
      await until(function () { return !!document.querySelector('#groupedResultsContainer > .group-grand-total'); }, 15000); await sleep(400);
      K.search(''); await sleep(1200);
      rclick(gth('V_NAME')); sub('stats'); var l0 = !!item('stats-dup'); closeMenu();
      K.search('Sum of H_AMT > 1'); await sleep(1200);
      rclick(gth('V_NAME')); sub('stats'); var l1 = !item('stats-dup') && infoMap()['Duplicates'] !== undefined; closeMenu();
      R.info.sumRead = [l0, l1, topKeys().length];
      R.chk.copiesSumRead = l0 && l1;
    },
    mdupbig: async function () {
      var big = {};
      ['V_NAME', 'V_STATUS'].forEach(function (c) { rclick(fth(c)); sub('stats'); big[c] = [!!item('stats-dup'), infoMap()['Duplicates']]; closeMenu(); });
      R.chk.dupCapCount = big.V_NAME[0] === true && big.V_NAME[1] === '210 (420 rows share 210 values)';
      R.chk.dupCapLength = big.V_STATUS[0] === true && big.V_STATUS[1] === '100 (200 rows share 100 values)';
      // (2026-12-12, copies) past the cap the line runs the filter's own count of copies
      var K = copiesKit();
      rclick(fth('V_STATUS')); sub('stats'); var bi = item('stats-dup'); if (bi) bi.click(); await sleep(1200);
      R.chk.dupCapFilters = !menu() && searchVal() === 'V_STATUS:copies > 1' && K.flat().length === 200;
      R.info.capClick = { box: searchVal(), n: K.flat().length };
      R.info.big = big;
    },
    // (2026-12-17, undoclean; the user: "Fix it") A column moved, hidden or shown and put back left the reader's own layout
    // behind in their browser, and a stored layout wins over the report's at every load: its author's later changes to the
    // columns never reached them. Stored only while it differs from what the page shows with nothing stored
    mundo: async function () {
      var K = await hsKit(), P = window.Penumbra, H = P.colWidthsHost, st0 = JSON.stringify(A().layout());
      function rec() { try { return JSON.parse(localStorage.getItem('penumbra_column_prefs') || '{}'); } catch (e) { return null; } }
      function stored() { var e = prefs(); return 'order' in e || 'visible' in e || 'isNumVisible' in e; }
      function back() { return JSON.stringify(A().layout()) === st0; }
      async function undo(re) { var b = undoBtn(re); if (b) b.click(); await sleep(350); return !!b; }
      var start = !('lrfix' in rec()), log = {}, bad = [];
      // each change is stored while it lasts; its Undo leaves nothing behind
      async function one(name, act, re) {
        await act(); var had = stored() && !back(), u = await undo(re);
        log[name] = { stored: had, undo: u, back: back(), left: prefs() };
        if (!(had && u && back() && !('lrfix' in rec()))) bad.push(name);
        return bad.indexOf(name) < 0;
      }
      R.chk.unMove = await one('move', function () { return choose(fth('V_NAME'), 'move-right'); }, /Moved V_NAME right/);
      R.chk.unEnds = (await one('start', function () { return choose(fth('V_DATE'), 'move-start'); }, /Moved V_DATE to the start/)) && (await one('end', function () { return choose(fth('V_ID'), 'move-end'); }, /Moved V_ID to the end/));
      R.chk.unHide = await one('hide', function () { return choose(fth('V_LINK'), 'hide'); }, /Hid V_LINK/);
      R.chk.unOnly = (await one('only', function () { return choose(fth('V_DATE'), 'only'); }, /Showing only V_DATE/)) && (await one('all', function () { return choose(fth('V_DATE'), 'showAll'); }, /Showing all/));
      R.chk.unNum = await one('num', function () { return choose(document.querySelector('#tableHeader th[data-column="#"]'), 'hide'); }, /Hid the row numbers/);
      R.chk.unSwap = await one('swap', async function () { await K.drag('V_NAME', 'V_AMOUNT'); rclick(fth('V_NAME')); await K.run('selSwapCols'); }, /Swapped V_NAME and V_AMOUNT/);
      K.CS.clear();
      R.info.each = log; R.info.start = start; R.info.bad = bad;
      // put back by hand: the same
      await choose(fth('V_NAME'), 'move-right'); var h1 = stored(); await choose(fth('V_NAME'), 'move-left');
      var byMove = h1 && back() && !('lrfix' in rec());
      await choose(fth('V_LINK'), 'hide'); var h2 = stored();
      var lay = A().layout(); lay.cols.forEach(function (c) { if (c.colName === 'V_LINK') c.visible = true; }); A().applyLayout(lay); await sleep(200);
      R.info.hand = { move: [h1, byMove], show: [h2, back(), prefs()] };
      R.chk.unHand = byMove && h2 && back() && !('lrfix' in rec());
      // two changes, the second undone: the first is the reader's own layout, as it was stored
      await choose(fth('V_NAME'), 'move-right'); var r1 = JSON.stringify(prefs());
      await choose(fth('V_LINK'), 'hide'); var r2 = JSON.stringify(prefs()); await undo(/Hid V_LINK/);
      R.info.two = { r1: r1, after: prefs() };
      R.chk.unKeeps = r1 !== r2 && stored() && JSON.stringify(prefs()) === r1;
      await choose(fth('V_NAME'), 'move-left');
      // the other things kept for the report stay: a width, a shading, the frozen count
      H.setUser('V_NAME', 222); P.colWidths.apply(); A().setFrozen(2); await sleep(100);
      function all() { var e = prefs(); return JSON.stringify(Object.keys(e).sort().map(function (k) { return [k, e[k]]; })); }
      var o1 = all(); await choose(fth('V_DATE'), 'move-left'); var o2 = stored(); await undo(/Moved V_DATE left/);
      R.info.other = { before: o1, after: prefs() };
      R.chk.unOthers = o2 && !stored() && all() === o1 && /222/.test(o1) && /"frozen",2/.test(o1);
      H.clearUser(); P.colWidths.apply(); A().setFrozen(0);
    },
    // ...the Settings panel's Save Column Layout: the same rule, and its notice says which it was
    mundop: async function () {
      var st0 = JSON.stringify(A().layout());
      function stored() { return 'order' in prefs(); }
      function said() { var l = window.__HC_MAIN_TOASTS || []; return l.length ? l[l.length - 1].replace(/<[^>]*>/g, '') : ''; }
      function spItem(n) { return Array.prototype.filter.call(document.querySelectorAll('#spColumnList .sp-col-item'), function (el) { return el.getAttribute('data-colname') === n || (el.querySelector('.sp-col-name') || {}).textContent === n; })[0] || null; }
      async function tick(name) {
        var r = spItem(name), c = r && r.querySelector('.sp-col-check'), ap = document.getElementById('spApply'); if (c) { c.click(); } await sleep(120);
        var en = !!c && !!ap && !ap.disabled, h0 = window.__HC_HIDES || 0; if (en) { ap.click(); await until(function () { return (window.__HC_HIDES || 0) > h0; }, 8000); } await sleep(200); return en;
      }
      A().openSettings(); await until(function () { return !!spItem('V_LINK'); }, 4000);
      var t1 = await tick('V_LINK'), s1 = said(), r1 = stored(), v1 = shownNames().indexOf('V_LINK') < 0;
      var t2 = await tick('V_LINK'), s2 = said(), r2 = stored();
      R.info.panel = { t: [t1, t2], said: [s1, s2], stored: [r1, r2], hid: v1 };
      R.chk.upStores = t1 && v1 && r1 && /SAVED: Column layout saved as a local preference/.test(s1);
      R.chk.upDrops = t2 && r1 && !r2 && JSON.stringify(A().layout()) === st0;
      R.chk.upSays = R.chk.upDrops && /SAVED: The columns are back to the report's own layout, so no personal layout is kept/.test(s2);
    },
    // ...the journal's columns and the reader's own calculated one, which the report's layout does not name: their places are known
    // only from the table with nothing stored, so one of them moved is a layout of the reader's own and stays
    mundoj: async function () {
      var J = '__JOURNAL_TOGGLE__k1', N = '__JOURNAL_NOTES', P = window.Penumbra;
      window._penumbraJournalKeyColumns = ['V_ID']; window._penumbraToggleState = { k1: {} }; window._penumbraRowNoteCounts = {};
      function paint() { P.journalPaintFor([{ key: 'k1', label: 'Done' }], true); }
      function heads() { return Array.prototype.map.call(document.querySelectorAll('#tableHeader > th'), function (t) { return t.getAttribute('data-column'); }).join(); }
      function aligned() { var h = heads(); return Array.prototype.slice.call(document.querySelectorAll('#resultsTable tbody tr'), 0, 20).every(function (tr) { return Array.prototype.map.call(tr.children, function (c) { return c.getAttribute('data-column'); }).join() === h; }); }
      function stored() { return 'order' in prefs(); }
      async function undo(re) { var b = undoBtn(re); if (b) b.click(); await sleep(350); return !!b; }
      paint(); await sleep(200);
      var h0 = heads();
      await choose(fth(J), 'move-end'); var h1 = heads(), s1 = stored();
      R.chk.ujKept = h1 !== h0 && s1 && prefs().order.indexOf(J) === prefs().order.length - 1;
      var u1 = await undo(/to the end/);
      R.info.jrn = { h0: h0, moved: s1, undo: u1, back: heads() === h0, left: prefs() };
      R.chk.ujUndo = s1 && u1 && heads() === h0 && !stored() && aligned();
      // a move, the journal drawn again (another reader's note), Undo
      await choose(fth('V_NAME'), 'move-right'); var s2 = stored(); paint(); await sleep(150); var u2 = await undo(/Moved V_NAME right/); paint(); await sleep(150);
      R.chk.ujPaint = s2 && u2 && heads() === h0 && !stored() && aligned();
      // the journal's columns arrive between a change and its Undo: they stay in the table, and nothing is stored
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable [data-column="' + J + '"], #resultsTable [data-column="' + N + '"]'), function (el) { el.parentNode.removeChild(el); });
      var bare = heads(); await choose(fth('V_NAME'), 'move-right'); var s3 = stored(); paint(); await sleep(150);
      var mid = heads(), u3 = await undo(/Moved V_NAME right/), right = heads(), al = aligned(); paint(); await sleep(150);
      R.info.late = { bare: bare, mid: mid, right: right, after: heads(), aligned: al, left: prefs() };
      R.chk.ujLate = s3 && u3 && right.indexOf(J) > 0 && right.indexOf(N) > 0 && al && heads() === h0 && aligned();
      // the reader's own calculated column: beside another column it is a layout of their own; a later move undone gives that one back
      await choose(fth('V_NAME'), 'calc-right');
      document.getElementById('pnbCalcName').value = 'NM2'; document.getElementById('pnbCalcFormula').value = '{V_NAME} & "!"';
      var f = document.getElementById('pnbCalcFmt'); if (f && f.querySelector('option[value="text"]')) f.value = 'text';
      document.getElementById('pnbCalcFormula').dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('pnbCalcGo').click();
      await until(function () { return !!fth('NM2'); }, 20000); await sleep(1200); paint(); await sleep(150);
      function own() { return JSON.stringify((prefs().order || []).filter(function (n) { return n.indexOf('__JOURNAL') !== 0; })); }
      var c0 = heads(), p0 = own(), at = shownNames();
      await choose(fth('V_DATE'), 'move-left'); await undo(/Moved V_DATE left/);
      R.info.calc = { shown: at, kept: p0, after: prefs().order };
      R.chk.ujCalc = at.indexOf('NM2') === at.indexOf('V_NAME') + 1 && /"V_NAME","NM2"/.test(p0) && heads() === c0 && own() === p0;
      // ...moved to the end, its place is the last one, stored or not
      await choose(fth('NM2'), 'move-end');
      var ce = shownNames(), o = prefs().order;
      R.chk.ujCalcEnd = ce[ce.length - 1] === 'NM2' && (!o || o[o.length - 1] === 'NM2');
    },
    // ...the editor saves in between: the report's layout is another one now, and what "put back" means with it
    mundos: async function () {
      function stored() { return 'order' in prefs(); }
      async function undo(re) { var b = undoBtn(re); if (b) b.click(); await sleep(350); return !!b; }
      async function save() { var n = window.__saves.length; $('#serverSaveIdInput').val('lrfix'); $('#confirmServerSaveBtn').prop('disabled', false).trigger('click'); await until(function () { return window.__saves.length > n; }, 8000); await sleep(900); return window.__saves.length > n; }
      var n0 = shownNames().join();
      await choose(fth('V_NAME'), 'move-right'); var moved = shownNames().join(), sv = await save(), sd = null;
      try { sd = JSON.parse(window.__saves[window.__saves.length - 1].state_data); } catch (e) { }
      // Undo after the save: the report has the moved layout now, so the one it goes back to is the editor's own and is stored
      var u = await undo(/Moved V_NAME right/), o1 = (prefs().order || []).filter(function (n) { return n !== '#'; }).slice(0, 4).join();
      R.info.save = { saved: sv, order: sd && sd.columnOrder && sd.columnOrder.slice(0, 4), undo: u, shown: shownNames(), order: o1, errs: (window.__errors || []).slice(-2) };
      R.chk.usUndo = sv && u && shownNames().join() === n0 && stored() && o1 === 'V_ID,V_NAME,V_AMOUNT,V_DATE';
      // ...and moved again, it is what the report has: nothing stored
      await choose(fth('V_NAME'), 'move-right');
      R.info.again = { shown: shownNames(), left: prefs() };
      R.chk.usAgain = sv && shownNames().join() === moved && !stored();
    },
    // ...what it is for: the reader opens the report again after its author changed the columns
    mundol: async function () {
      var step = sessionStorage.getItem('zz_step') || '1', log = JSON.parse(sessionStorage.getItem('zz_log') || '{}');
      function stored() { return 'order' in prefs(); }
      async function undo(re) { var b = undoBtn(re); if (b) b.click(); await sleep(350); return !!b; }
      async function again(next) {
        var o = {}; for (var i = 0; i < localStorage.length; i++) { o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); }
        sessionStorage.setItem('zz_ls', JSON.stringify(o)); sessionStorage.setItem('zz_step', next); sessionStorage.setItem('zz_log', JSON.stringify(log));
        location.reload(); await new Promise(function () { });
      }
      if (step === '1') { log.first = shownNames(); await choose(fth('V_NAME'), 'move-right'); log.moved = shownNames(); log.undo = await undo(/Moved V_NAME right/); log.left1 = prefs(); await again('2'); }   // the report as it was
      if (step === '2') { log.second = shownNames(); await choose(fth('V_LINK'), 'hide'); log.kept = prefs().visible; await again('3'); }   // V_DATE first, V_STATUS hidden by its author
      if (step === '3') { log.third = shownNames(); var l = A().layout(); l.cols.forEach(function (c) { if (c.colName === 'V_LINK') c.visible = true; }); A().applyLayout(l); await sleep(200); log.put = shownNames(); log.left3 = prefs(); await again('4'); }
      log.fourth = shownNames(); sessionStorage.clear();   // ...then only V_ID and V_AMOUNT
      R.info.load = log;
      R.chk.ulAuthor = log.undo && log.first.join() === 'V_ID,V_NAME,V_AMOUNT,V_DATE,V_LINK,V_STATUS' && log.second.join() === 'V_DATE,V_ID,V_NAME,V_AMOUNT,V_LINK';
      // a layout the reader did not put back stays theirs, whatever the report does
      R.chk.ulOwn = log.third.join() === log.second.filter(function (n) { return n !== 'V_LINK'; }).join();
      // opened with a stored layout: put back to what the report has by now, it is dropped as well
      R.chk.ulBack = log.put.join() === 'V_DATE,V_ID,V_NAME,V_AMOUNT,V_LINK' && !('order' in log.left3) && log.fourth.join() === 'V_ID,V_AMOUNT';
    },
    // ...and the real notices: one closes with its Undo, an older one's Undo is gone, the ones left count down
    mundon: async function () {
      var K = await hsKit(), P = window.Penumbra, H = P.colWidthsHost, W = P.colWidths;
      window.show_text = window.__realShow;
      function cards(re) { return Array.prototype.filter.call(document.querySelectorAll('#action_overlay .pnb-toast-card:not(.pnbt-leave)'), function (c) { return re.test(c.textContent); }); }
      function btn(c, cls) { var b = c && c.querySelector(cls); return b && b.getClientRects().length ? b : null; }
      async function clear() { Array.prototype.forEach.call(document.querySelectorAll('#action_overlay .pnb-toast-x'), function (x) { x.click(); }); await sleep(300); }
      function real(el) { var r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, view: window, button: 0, clientX: r.left + 3, clientY: r.top + 3 }; document.getElementById('action_overlay').dispatchEvent(new MouseEvent('mouseenter', { bubbles: false })); el.focus(); el.dispatchEvent(new MouseEvent('mousedown', o)); el.dispatchEvent(new MouseEvent('mouseup', o)); el.click(); }
      R.info.real = typeof window.show_text;
      await clear();
      // the mouse on the notice, as after any click on it: it goes all the same
      var n0 = shownNames().join();
      await choose(fth('V_NAME'), 'move-right'); var c1 = cards(/Moved V_NAME right/), b1 = btn(c1[0], '.pnb-hm-undo'); if (b1) real(b1); await sleep(500);
      R.info.closes = { had: !!b1, left: cards(/Moved V_NAME right/).length, shown: shownNames().join() === n0 };
      R.chk.unCloses = !!b1 && shownNames().join() === n0 && cards(/Moved V_NAME right/).length === 0;
      // ...and what is on screen after it counts down: the stack is not left paused by the focus that went with the button
      document.getElementById('action_overlay').dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
      var foc = null; document.getElementById('action_overlay').addEventListener('click', function (e) { if (e.target.closest('.pnb-toast-x')) foc = document.activeElement; }, true);
      await choose(fth('V_NAME'), 'move-right'); var b2 = btn(cards(/Moved V_NAME right/)[0], '.pnb-hm-undo'); if (b2) { b2.focus(); b2.click(); } var letGo = foc === document.body; await sleep(300);   // (Firefox and Safari raise no focusout for a focused element taken away)
      window.show_text('<p>zz short</p>', 700); var up = cards(/zz short/).length; await sleep(2200);
      R.info.counts = { had: !!b2, letGo: letGo, up: up, left: cards(/zz short/).length };
      R.chk.unCounts = !!b2 && letGo && up === 1 && cards(/zz short/).length === 0;
      await clear();
      // two changes: only the newest notice has an Undo; the older one keeps its message
      await choose(fth('V_NAME'), 'move-right'); await choose(fth('V_LINK'), 'hide');
      var old = cards(/Moved V_NAME right/)[0], nw = cards(/Hid V_LINK/)[0];
      R.info.older = { old: !!old, oldUndo: !!btn(old, '.pnb-hm-undo'), newUndo: !!btn(nw, '.pnb-hm-undo') };
      R.chk.unOlder = !!old && !btn(old, '.pnb-hm-undo') && !!btn(nw, '.pnb-hm-undo');
      var bn = btn(nw, '.pnb-hm-undo'); if (bn) bn.click(); await sleep(400);
      R.chk.unOlderStays = R.chk.unOlder && cards(/Hid V_LINK/).length === 0 && cards(/Moved V_NAME right/).length === 1;
      await choose(fth('V_NAME'), 'move-left'); await clear();
      // a width: the same. The same fit twice running: the notice on screen has an Undo that works
      function mine(n) { return H.state().user[n]; }
      W.fit(fth('V_NAME')); await sleep(60); var w1 = btn(cards(/V_NAME fitted to its content/)[0], '.pnb-colw-undo'), had1 = !!mine('V_NAME'); if (w1) real(w1); await sleep(500);
      R.info.width = { had: !!w1, left: cards(/V_NAME fitted/).length, mine: mine('V_NAME') };
      R.chk.uwCloses = !!w1 && had1 && mine('V_NAME') === undefined && cards(/V_NAME fitted/).length === 0;
      document.getElementById('action_overlay').dispatchEvent(new MouseEvent('mouseleave', { bubbles: false })); await clear();
      W.fit(fth('V_DATE')); await sleep(60); H.setUser('V_DATE', 300); W.apply(); W.fit(fth('V_DATE')); await sleep(60);
      var two = cards(/V_DATE fitted to its content/), live = two.map(function (c) { return btn(c, '.pnb-colw-undo'); }).filter(Boolean), fit = mine('V_DATE'); if (live.length) live[live.length - 1].click(); await sleep(400);
      R.info.twice = { cards: two.length, undo: live.length, fit: fit, after: mine('V_DATE') };
      R.chk.uwTwice = live.length === 1 && fit !== 300 && mine('V_DATE') === 300;
      await clear();
      // an older width notice: no Undo there that would take the newest one's away
      W.fit(fth('V_NAME')); await sleep(60); W.fit(fth('V_AMOUNT')); await sleep(60);
      var oo = cards(/V_NAME fitted/)[0], on = cards(/V_AMOUNT fitted/)[0], ob = oo && oo.querySelector('.pnb-colw-undo'); var gone = !btn(oo, '.pnb-colw-undo'); if (ob) ob.click(); await sleep(60);
      var bb = btn(on, '.pnb-colw-undo'); if (bb) bb.click(); await sleep(400);
      R.info.olderW = { old: !!oo, gone: gone, newest: !!bb, mine: [mine('V_NAME') !== undefined, mine('V_AMOUNT') !== undefined] };
      R.chk.uwOlder = !!oo && gone && !!bb && mine('V_AMOUNT') === undefined && mine('V_NAME') !== undefined;
      H.clearUser(); W.apply(); await clear();
    },
    // ...in a grouped view, where every group is drawn again
    gundo: async function () {
      function stored() { return 'order' in prefs(); }
      async function undo(re) { var b = undoBtn(re); if (b) b.click(); await sleep(600); return !!b; }
      function g() { return shownNames('#groupedResultsContainer table thead th[data-colname]').slice(0, 6).join(); }
      var g0 = g(), st0 = JSON.stringify(A().layout());
      await choose(gth('V_NAME'), 'move-right'); await sleep(300); var g1 = g(), s1 = stored(), u1 = await undo(/Moved V_NAME right/), l1 = stored();
      await choose(gth('V_LINK'), 'hide'); await sleep(300); var s2 = stored(), u2 = await undo(/Hid V_LINK/);
      R.info.group = { g0: g0, g1: g1, back: g(), stored: [s1, l1, s2, stored()], undo: [u1, u2] };
      R.chk.ugUndo = g1 !== g0 && s1 && u1 && !l1 && s2 && u2 && g() === g0 && !stored() && JSON.stringify(A().layout()) === st0;
    },
    mexcl: async function () {
      var td = document.querySelector('#resultsTable tbody tr td a');
      R.chk.cellNative = !!td && !rclick(td) && !menu();
      var num = document.querySelector('#tableHeader th[data-column="#"]');
      // (round 20) the '#' heading has a menu of its own now
      R.chk.numMenu = !!num && rclick(num) && !!menu();
      closeMenu();
      document.body.classList.add('snapshot-comparison-active');
      R.chk.compareNative = !rclick(fth('V_NAME')) && !menu();
      document.body.classList.remove('snapshot-comparison-active');
    }
  };
  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String((e && e.stack) || e); R.chk.__fatal = R.fatal; }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    if (R.fatal) R.errors.push('driver: ' + R.fatal.slice(0, 300));
    window.__HCRESULT = R; window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
