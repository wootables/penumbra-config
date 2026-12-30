// ncols, the page's half: what a scenario (run.py) reads of the table, a note's card, the cards and the journal window. Rows go by their place in
// the fixture (0 = 25401 Exempt), Notes columns by their key ('' = the first).
window.NC = (function () {
  var SEP = '\u2405', FX = window.__rowsFixture, N = {};
  var txt = function (e) { return e ? e.textContent.replace(/[\u25B2\u25BC]/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim() : null; };
  var seen = function (e) { return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  N.txt = txt; N.seen = seen;
  N.key = function (i) { return window.__keyOf(FX[i]); };
  N.nk = function (i, ck) { return N.key(i) + (ck ? SEP + ck : ''); };
  N.col = function (ck) { return '__JOURNAL_NOTES' + (ck ? '__' + ck : ''); };
  N.heads = function (sel) { return [].filter.call(document.querySelectorAll((sel || '#tableHeader') + ' > th'), seen).map(txt); };
  N.rows = function () {   // every row on the page that has a Notes column, flat or grouped
    var g = document.getElementById('groupedResultsContainer');   // the flat rows stay in the page behind a grouped view
    return [].filter.call(document.querySelectorAll(g && g.getClientRects().length ? '#groupedResultsContainer tr' : '#resultsTable > tbody > tr'), function (tr) { return tr.querySelector(':scope > td .journal-notes-btn'); });
  };
  N.rowKey = function (tr) { return tr.querySelector(':scope > td .journal-notes-btn').getAttribute('data-row-key').split(SEP)[0]; };
  N.tr = function (i) { var k = N.key(i); return N.rows().filter(function (tr) { return N.rowKey(tr) === k; })[0] || null; };
  N.td = function (i, dc) { var tr = N.tr(i); return tr ? tr.querySelector(':scope > td[data-column="' + dc + '"]') : null; };
  N.btn = function (i, ck) { var td = N.td(i, N.col(ck)); return td ? td.querySelector('.journal-notes-btn') : null; };
  N.cell = function (i, ck) { var b = N.btn(i, ck); return b ? [txt(b.querySelector('.journal-notes-count')), txt(b.querySelector('.journal-notes-preview')) || ''] : null; };
  N.who = function (i, ck) { return ['BY', 'ON'].map(function (k) { return txt(N.td(i, '__JOURNAL_' + k + '____notes' + (ck ? '__' + ck : ''))); }); };
  N.line = function (i) { var o = {}; [].forEach.call(N.tr(i).children, function (td) { var c = td.getAttribute('data-column'); if (/^__JOURNAL_(NOTES|BY|ON)/.test(c)) o[c.replace(/^__JOURNAL_/, '')] = txt(td); }); return o; };
  N.all = function () { return FX.map(function (r, i) { return N.tr(i) ? N.line(i) : null; }); };
  N.shown = function () {   // the rows a filter left, by their place in the fixture
    return N.rows().filter(function (tr) { return seen(tr) && !tr.classList.contains('search-hidden'); }).map(function (tr) { var k = N.rowKey(tr); return FX.findIndex(function (r) { return window.__keyOf(r) === k; }); });
  };
  N.card = function () {
    var cs = [].filter.call(document.querySelectorAll('.journal-pvnote-card'), seen), c = cs[0];
    if (!c) return null;
    var box = c.querySelector('.journal-rownote-input, .pnb-sharednote-input');
    return { n: cs.length, title: txt(c.querySelector('.journal-rownote-title')), ref: txt(c.querySelector('.journal-rownote-ref')), key: c.getAttribute('data-pvn-key'), label: c.getAttribute('aria-label'),
      shared: !!c.querySelector('.pnb-sharednote'), text: txt(c.querySelector('.pnb-sharednote-text')),
      notes: [].map.call(c.querySelectorAll('.journal-rownote-item'), function (n) { return { id: n.getAttribute('data-note-id'), who: txt(n.querySelector('.journal-rownote-author, .journal-note-author')), text: txt(n.querySelector('.journal-rownote-text, .journal-note-text')), reply: n.classList.contains('journal-rownote-reply') }; }),
      box: seen(box) ? box.innerText.replace(/\u00a0/g, ' ').replace(/\n+$/, '') : null, status: txt([].filter.call(c.querySelectorAll('.journal-rownote-status, .pnb-sharednote-status'), function (e) { return seen(e) && txt(e); })[0]) };
  };
  N.menu = function () { return [].filter.call(document.querySelectorAll('.pnb-hm-item, .journal-row-menu-item, .cs-menu-item'), seen).map(txt); };
  N.toast = function () { return [].filter.call(document.querySelectorAll('#undo_text, .pnb-toast, #textDiv, .journal-toast'), seen).map(txt).join(' | '); };
  N.quiet = function () { return !window.__REALWAIT && !window.__jPending && !(window.jQuery && jQuery.active); };
  return N;
})();
