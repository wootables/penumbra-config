// The list's server, and what the page is asked. The reports: 60 of them, three with a long name or a second line in each ten, some with tags, tasks, a snapshot, a heart; 6 deleted ones.
(function () {
  'use strict';
  var P = function (n) { return (n < 10 ? '0' : '') + n; }, W = ['Awards by college', 'Proposal pipeline', 'IACUC protocols that expire this quarter, with their investigators and the rooms they use', 'Effort by person', 'Subawards', 'Cost share, all sponsors', 'Invoices past due', 'Training that has run out', 'F&A by department', 'COI flags'];
  function rep(i) {
    var upd = P(1 + i % 28) + '-NOV-26 09.' + P(i % 60) + '.00.000000 AM', st = { query: 'select 1 from dual', reportTitle: W[i % 10], viewOptions: {} }; if (i % 5 === 1) st.reportSubtitle = 'Updated each night from RADAR, for the department offices';
    return { ID: String(1000 + i), SHORT_ID: 'rep-' + P(i) + (i % 7 === 3 ? '-with-a-long-short-id' : ''), TITLE: W[i % 10] + ' ' + P(i), OWNER_ID: 'owner' + (i % 4), AUTHORIZED: i % 3 ? 'public' : 'ospadmin, tester', CREATED_AT: upd, UPDATED_AT: upd, STATE_DATA: JSON.stringify(st), LAST_ACCESSED_AT: null, LAST_ACCESSED_BY: null,
      SNAPSHOT_COUNT: i % 4 === 0 ? 2 : 0, LAST_SNAPSHOT_AT: null, LAST_SNAPSHOT_BY: null, LAST_ROW_COUNT: null, LAST_COL_COUNT: null, LAST_QUERY_MS: null, LAST_RUN_AT: null, TASKS: [], ACTIVE_TASK_COUNT: 0, PRESET_COUNTS: {}, EDITORS: [], TAGS: i % 4 === 1 ? ['finance', 'monthly'] : [] };
  }
  var ALL = [], DEL = []; for (var i = 0; i < 60; i++) ALL.push(rep(i));
  if (Q.get('rich')) {   // four reports that between them hold everything a row can show: hearts, a key, every badge, tags, people, times; one of them encrypted
    var full = { pagination: { rows: 100 }, query: 'select 1 from dual', reportTitle: 'All of it', reportSubtitle: 'Updated each night from RADAR, for the department offices', sortCriteria: [{ colIdentifier: 'DEPT', direction: 'asc' }], viewOptions: { journalEnabled: true, journalRowNotes: true, theme: 'theme-ember' } }, t = '20-NOV-26 09.15.00.000000 AM', run = { LAST_RUN: t, TASK_TYPE: 'EMAIL', OPTIONS: '{}' };
    var more = { STATE_DATA: JSON.stringify(full), SNAPSHOT_COUNT: 2, LAST_SNAPSHOT_AT: t, LAST_SNAPSHOT_BY: 'ann', LAST_ROW_COUNT: 6000, LAST_COL_COUNT: 83, LAST_QUERY_MS: 1500, LAST_RUN_AT: t, LAST_ACCESSED_AT: t, LAST_ACCESSED_BY: 'ann', PRESET_COUNTS: { pivot: 2 }, EDITORS: [{ user: 'owner0', via: 'owner' }, { user: 'kim', via: 'acf-*' }], TAGS: ['finance', 'monthly'] };
    var who = { reviewers: ['ann', 'bob'], names: { ann: 'Ann Smith', bob: 'Bob Jones' } };
    Object.assign(ALL[0], more, { TASKS: [Object.assign({ IS_ACTIVE: 1 }, run), Object.assign({ IS_ACTIVE: 0 }, run)], ACTIVE_TASK_COUNT: 1, VERIFIED: Object.assign({ state: 'verified', by: ['ann'], due: '2027-03-01' }, who) });
    Object.assign(ALL[1], more, { TASKS: [Object.assign({ IS_ACTIVE: 0 }, run)], VERIFIED: Object.assign({ state: 'pending', waiting: ['bob'] }, who) });
    Object.assign(ALL[2], { STATE_DATA: JSON.stringify({ encrypted: true, content: 'PENUMBRA_x' }), VERIFIED: Object.assign({ state: 'due', due: '2026-10-01' }, who) });
  }
  for (var d = 0; d < 6; d++) DEL.push({ SHORT_ID: 'gone-' + P(d), TITLE: 'A report that was deleted ' + P(d), OWNER_ID: 'owner1', DELETED_AT: P(3 + d) + '-OCT-26 09.00.00.000000 AM', DELETED_BY: 'tester', AUDIT_ID: 50 + d, IS_LIVE: d === 2 ? 1 : 0 });
  try { localStorage.clear(); localStorage.setItem('penumbra_favorite_server_reports', JSON.stringify(Q.get('rich') ? ['rep-00'] : [])); if (Q.get('pref')) localStorage.setItem('penumbra_repo_columns', Q.get('pref')); } catch (e) { }
  $.ajax = function (o) {
    var q = (o && o.data) || {}, r = { status: 'success', data: [] };
    if (o.url === 'get_server_reports.php') {
      if (q.mode === 'initial') r = { status: 'success', data: ALL.slice(0, 40), total_count: 60 };
      if (q.mode === 'loadmore') r = { status: 'success', data: ALL.slice(+q.offset, +q.offset + 100), total_count: 60 };
      if (q.mode === 'search') { var t = String(q.search || '').toLowerCase(), f = ALL.filter(function (x) { return (x.SHORT_ID + ' ' + x.TITLE).toLowerCase().indexOf(t) >= 0; }); r = { status: 'success', data: f, total_count: f.length }; }
      if (q.mode === 'deleted') r = { status: 'success', data: DEL };
    }
    r = JSON.parse(JSON.stringify(r)); var D = $.Deferred(), x = D.promise({ abort: function () { }, readyState: 4, status: 200, statusText: 'OK' });
    setTimeout(function () { if (o.success) o.success(r, 'success', x); D.resolve(r, 'success', x); if (o.complete) o.complete(x, 'success'); }, 5); return x;
  };
  window.THEMES = Object.keys(window.PENUMBRA_THEMES || {}).map(function (t) { return t.replace(/^theme-/, ''); }).filter(function (t) { return !/easy-read/.test(t); });
  window.setTheme = function (t) {   // as the app's applyTheme does it
    t = 'theme-' + t; var b = document.body, row = PENUMBRA_THEMES[t]; if (!row) throw new Error('no theme ' + t);
    Object.keys(PENUMBRA_THEMES).forEach(function (k) { b.classList.remove(k); }); if (t !== 'theme-default') b.classList.add(t); b.setAttribute('data-theme', t); b.classList.toggle('is-dark', !!row.isDark); document.documentElement.classList.toggle('pnb-root-dark', !!row.isDark); b.classList.toggle('registry-theme', !!row.modern); return t;
  };
  window.density = function (d) { document.body.classList.remove('density-compact', 'density-easy-read'); if (d && d !== 'regular') document.body.classList.add('density-' + d); };
  var wait = window.wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  window.until = async function (f, no) { for (var i = 0; i < 200; i++) { var v = f(); if (v) return v; await wait(25); } throw new Error(no); };
  window.rows = function () { return [].slice.call(document.querySelectorAll('#serverReportListTable tbody tr[data-report-id]')); };
  window.box = function () { return document.querySelector('.sr-list-scroll'); };
  window.openList = async function () { document.body.offsetWidth; window.PenumbraRepo.open(); await until(function () { return rows().length >= 40; }, 'the list did not come: ' + JSON.stringify(ERR)); await until(function () { return document.activeElement && document.activeElement.id === 'reportFilterInput'; }, 'the search box did not get the focus'); await rest(); return rows().length; };
  // the list has come to rest: the same rows in the same place for a quarter of a second (on a busy computer it is drawn once more after it is there)
  var rest = window.rest = async function () { for (var i = 0, n = 0, was, row; i < 150 && n < 6; i++) { var r = rows()[0], at = [where().head, box().clientHeight, rows().length].join(); n = at === was && r === row ? n + 1 : 0; was = at; row = r; await wait(40); } };
  window.rest0 = async function () { for (var i = 0, n = 0, was; i < 100 && n < 5; i++) { var t = document.querySelector('#serverReportListTable tbody').innerHTML; n = t === was ? n + 1 : 0; was = t; await wait(40); } };   // the same for a list without reports
  // what was changed last is on the screen: with less motion asked for, every change of a look counts one frame later (Firefox says the old one till then)
  window.settled = async function () { for (var i = 0; i < 3; i++) await new Promise(function (r) { requestAnimationFrame(r); }); for (i = 0; i < 50 && document.getAnimations().some(function (a) { return window.CSSTransition && a instanceof CSSTransition; }); i++) await wait(20); return 1; };
  window.manage = async function (on) {   // the way a reader does it: List options, Manage Mode
    var is = !!document.querySelector('#serverReportListTable th[data-colkey="SEL"]'); if (is === !!on) return is;
    document.getElementById('repoColsBtn').click(); await wait(60); document.getElementById('repoManageBtn').click(); await wait(500); var p = document.getElementById('repoColsPanel'); if (p && !p.hidden && p.style.display !== 'none') document.getElementById('repoColsBtn').click(); await wait(80);
    await until(function () { return !document.querySelector('.sr-arrive-flash'); }, 'the flash of the new columns does not end'); return !!document.querySelector('#serverReportListTable th[data-colkey="SEL"]');
  };
  var R = function (e) { var q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; };
  // where things stand: the box the list scrolls in, its heading (with the bars above it), and the row that is selected or has the focus
  window.where = function () {
    var b = box(), t = document.getElementById('serverReportListTable'), s = document.querySelector('#serverReportListTable tbody tr.selected'), f = document.activeElement, fr = f && f.closest ? f.closest('#serverReportListTable tbody tr') : null, all = rows();
    var c = b.getBoundingClientRect(), z = pnbZoomOf(b); return { box: [c.left, c.top, c.left + b.clientWidth * z, c.bottom - (b.offsetHeight - b.clientHeight) * z], head: R(t.tHead.rows[0].cells[0])[3], sel: s && R(s), seli: s ? all.indexOf(s) : -1, foc: fr && R(fr), foci: fr ? all.indexOf(fr) : -1, on: f ? (f.id || f.className || f.tagName) : '', ring: f && f.matches ? f.matches(':focus-visible') : false, top: b.scrollTop, n: all.length };
  };
  // the colors of a row's words and lines, and how they stand on what is under them
  var C = function (c) { var m = /^color\(srgb ([^)]+)\)/.exec(c), k = m ? 255 : 1, p = (m || /\(([^)]+)\)/.exec(c) || [0, '0 0 0 0'])[1].split(/[ ,\/]+/).map(parseFloat); return [p[0] * k, p[1] * k, p[2] * k, p.length > 3 ? p[3] : 1]; };
  var over = function (a, b) { return [0, 1, 2].map(function (i) { return a[i] * a[3] + b[i] * (1 - a[3]); }).concat(1); };
  var lum = function (c) { var q = c.slice(0, 3).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; };
  var ct = function (a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  var ground = function (e) { var up = [], g = [255, 255, 255, 1]; for (; e; e = e.parentElement) { var c = C(getComputedStyle(e).backgroundColor); up.push(c); if (c[3] === 1) break; } while (up.length) g = over(up.pop(), g); return g; };
  var hexa = window.hexa = function (c) { if (typeof c === 'string') c = C(c); return c.slice(0, 3).map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('') + (c[3] < 1 ? '/' + Math.round(c[3] * 100) : ''); };
  // every word and icon of a row: [the column and what it is, contrast, color]
  window.words = function (r) {
    var out = {}, put = function (e, td, icon, c) { var k = td.getAttribute('data-col') + (e === td ? '' : '.' + ((typeof e.className === 'string' && e.className.trim().split(/\s+/).slice(0, 2).join('.')) || e.tagName.toLowerCase())) + (icon ? ' icon' : ''), g = ground(e), v = ct(over(c, g), g); if (!out[k] || v < out[k][0]) out[k] = [v, hexa(c)]; };
    [].forEach.call(r.cells, function (td) {
      var w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) { var e = n.parentElement; if (n.nodeValue.trim() && !e.closest('svg') && e.getClientRects().length) put(e, td, false, C(getComputedStyle(e).color)); }
      td.querySelectorAll('svg').forEach(function (s) { put(s.parentElement, td, true, C(getComputedStyle(s).color)); });
    }); return out;
  };
  // the lines of the list's headings and of some of its rows, each as {color: how many}; beside them those of a cell in any table of the app, and the soft grid that the reports' tables have on dark themes
  window.lines = function (rs) {
    var one = function (cells, side) { var o = {}; [].forEach.call(cells, function (c) { var s = getComputedStyle(c); if (parseFloat(s['border' + side + 'Width']) && s['border' + side + 'Style'] === 'solid') { var k = hexa(C(s['border' + side + 'Color'])); o[k] = (o[k] || 0) + 1; } else o.none = (o.none || 0) + 1; }); return o; };
    var h = document.createElement('div'); h.innerHTML = '<table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table><i style="color: var(--pnb-grid)">a</i>'; document.body.appendChild(h);
    var t = h.querySelector('table'), head = document.getElementById('serverReportListTable').tHead.rows[0].cells, body = [].concat.apply([], rs.map(function (r) { return [].slice.call(r.cells); })), out = { grid: hexa(C(getComputedStyle(h.querySelector('i')).color)), any: {}, body: {}, head: {}, n: [head.length, body.length] };
    ['Left', 'Right', 'Bottom'].forEach(function (d) { out.any[d] = [t.rows[0], t.rows[1]].map(function (r) { return Object.keys(one([r.cells[0]], d))[0]; }); out.body[d] = one(body, d); out.head[d] = one(head, d); });
    h.remove(); return out;
  };
  window.quiet = function () { return hexa(C(getComputedStyle(document.getElementById('serverReportListTable').parentElement).getPropertyValue('--text-muted').trim().replace(/^#(..)(..)(..)$/, function (m, a, b, c) { return 'rgb(' + [a, b, c].map(function (x) { return parseInt(x, 16); }).join() + ')'; }))); };
})();
