// In the page: what every row and cell looks like, and what SHOULD light for the cell under the pointer.
window.RH = (function () {
  var R = { theme: 'theme-default' }, T = document.getElementById('pivotResultTable'), ALL = [];
  var shown = function (e) { return e.getClientRects().length > 0; };
  // ---- a theme: the classes applyTheme() puts on <body>, without the rest of it
  R.setTheme = function (ids, id, dark, modern) {
    var b = document.body; ids.forEach(function (x) { b.classList.remove(x); });
    if (id !== 'theme-default') b.classList.add(id);
    b.setAttribute('data-theme', id); b.classList.toggle('is-dark', dark); b.classList.toggle('registry-theme', modern); R.theme = id;
  };
  R.colour = function (v, prop) { var d = document.createElement('div'); d.style[prop || 'backgroundColor'] = v; document.body.appendChild(d); var c = getComputedStyle(d)[prop || 'backgroundColor']; d.remove(); return c; };
  // ---- finding things in the pivot by what they are
  var rows = function () { return Array.from(T.tBodies[0].rows).filter(shown); };
  var span = function (c) { var n = c.getAttribute('rowspan'); return !!n && n !== '1'; };
  var fill = function (c) { return c.classList.contains('pnb-heat-fill') || /background/.test(c.getAttribute('style') || ''); };   // a fill of its own: the fill IS its colour
  var labels = function (r) { return Array.from(r.cells).filter(function (c) { return c.hasAttribute('data-row-field') && shown(c); }); };
  var spans = function (r) { return labels(r).filter(span); };
  var plain = function (r) { return Array.from(r.cells).filter(function (c) { return shown(c) && c.getAttribute('data-agg-idx') === '1' && !c.classList.contains('pivot-grand-total'); }); };   // the value without a colour scale
  var arrow = function (c) { return c.querySelector('.pivot-collapse-toggle'); };
  var closed = function (c) { var a = c && arrow(c); return !!a && a.getAttribute('aria-expanded') === 'false'; };
  var nth = function (a, what, k) { var x = a[k || 0]; if (!x) throw new Error('this pivot has no ' + what); return x; };
  var first = function () { return nth(rows().filter(function (r) { return spans(r).length === 2; }), 'row with two spanning labels', 1); };      // the first row of the second group
  var later = function () { var r = first().nextElementSibling; while (!shown(r)) r = r.nextElementSibling; return r; };
  var sub = function () { return nth(rows().filter(function (r) { return spans(r).length === 1 && labels(r).length === 2; }), 'row with one spanning label'); };
  var one = function () { return nth(rows().filter(function (r) { return labels(r).some(function (c) { return c.getAttribute('rowspan') === '1'; }); }), 'label that spans one row'); };
  var fold0 = function () { return nth(rows().filter(function (r) { return closed(r.cells[0]); }), 'collapsed group'); };
  var fold1 = function (top) { return nth(rows().filter(function (r) { return closed(r.cells[1]) && shown(r.cells[0]) === top; }), 'collapsed inner group' + (top ? ' at the top of its group' : '')); };
  var own = function () { return nth(Array.from(T.querySelectorAll('td[data-rh-own]')), 'cell of our own colour'); };
  // name: [the page it needs ('d' as drawn, 'f' with groups folded, 'b' both), the element, at its lower end?]
  R.PLACES = {
    'a value in the first row of a group': ['b', function () { return plain(first())[0]; }],
    'the label of the group': ['b', function () { return spans(first())[0]; }],
    'a value in a later row': ['b', function () { return plain(later())[0]; }],
    'the label of the inner group': ['b', function () { return spans(first())[1]; }],
    'a shaded value in the first row': ['b', function () { return nth(Array.from(first().cells).filter(fill), 'shaded cell'); }],
    'the innermost label of the first row': ['b', function () { return labels(first())[2]; }],
    'the total at the end of the first row': ['b', function () { return first().querySelector('td.pivot-grand-total:last-child'); }],
    'the label of the group, level with its last row': ['b', function () { return spans(first())[0]; }, true],
    'the arrow in the label of the group': ['b', function () { return arrow(spans(first())[0]); }],
    'the arrow in the label of the inner group': ['b', function () { return arrow(spans(first())[1]); }],
    'the innermost label of a later row': ['b', function () { return labels(later())[0]; }],
    'a value in the first row of the next inner group': ['b', function () { return plain(sub())[0]; }],
    'the label of the next inner group': ['b', function () { return spans(sub())[0]; }],
    'a cell with a background of its own': ['b', own],
    'a value beside it': ['b', function () { return plain(own().parentNode)[1]; }],
    'a label that spans one row': ['d', function () { return labels(one()).filter(function (c) { return c.getAttribute('rowspan') === '1'; })[0]; }],
    'a value in the row of that label': ['d', function () { return plain(one())[0]; }],
    'the label of a collapsed group': ['f', function () { return fold0().cells[0]; }],
    'a value of a collapsed group': ['f', function () { return plain(fold0())[0]; }],
    'the label of a collapsed inner group': ['f', function () { return fold1(false).cells[1]; }],
    'a value of a collapsed inner group': ['f', function () { return plain(fold1(false))[0]; }],
    'the label of a collapsed inner group at the top of its group': ['f', function () { return fold1(true).cells[1]; }],
    'a value of that inner group': ['f', function () { return plain(fold1(true))[0]; }],
    'the label of the group beside it': ['f', function () { return fold1(true).cells[0]; }]
  };
  R.SHORT = { d: ['a value in the first row of a group', 'the label of the group'], f: ['a value in a later row', 'the label of a collapsed group'] };
  R.names = function (page, short) { return short ? R.SHORT[page] : Object.keys(R.PLACES).filter(function (n) { var k = R.PLACES[n][0]; return k === 'b' || k === page; }); };
  // folds the last group, and the last and the first inner group that still show
  R.fold = function () {
    var click = function (lvl, at) { var a = Array.from(T.querySelectorAll('tbody .pivot-collapse-toggle[data-group-level="' + lvl + '"]')).filter(shown); a[at < 0 ? a.length + at : at].click(); };
    click(0, -1); click(1, -1); click(1, 0); return rows().length;
  };
  R.ownFill = function () { var c = plain(rows()[4])[0]; c.setAttribute('data-rh-own', '1'); c.style.background = 'rgb(200, 120, 40)'; return 1; };
  // a point on that element that really hits it; scrolls it into view unless told to stay
  R.at = function (name, stay) {
    var P = R.PLACES[name], el = P[1](), low = P[2]; if (!stay) el.scrollIntoView({ block: low ? 'end' : 'center', inline: 'nearest' });
    var b = el.getBoundingClientRect(), k = [0, 0.18, -0.18, 0.36, -0.36];
    for (var fy = 0; fy < 5; fy++) for (var fx = 0; fx < 5; fx++) {
      var x = Math.round(b.left + b.width * (0.5 + k[fx])), y = Math.round(low ? b.bottom - 5 - fy * 3 : b.top + Math.min(b.height, 24) * (0.5 + k[fy] * 0.8)), h = document.elementFromPoint(x, y);
      if (h && el.contains(h)) return [x, y];
    }
    throw new Error('nothing to point at: ' + name);
  };
  // ---- looks
  R.els = function () { return Array.from(T.querySelectorAll('tbody tr, tbody td')); };
  R.look = function (e) { var s = getComputedStyle(e); return [s.backgroundColor, s.backgroundImage, s.color].join(' | '); };
  R.rest = function () { ALL = R.els(); R.was = ALL.map(R.look); return ALL.length; };
  R.hovered = function () { var l = document.querySelectorAll('#pivotResultTable tbody td:hover'); return l.length ? l[l.length - 1] : null; };
  // What the rules promise, from the markup alone: the whole row under the pointer, but never a label that spans rows and never
  // a cell with a fill of its own; nothing at all while the pointer is on a label that spans rows.
  R.promised = function () { var td = R.hovered(); return !td || span(td) ? [] : Array.from(td.parentNode.cells).filter(function (c) { return !span(c) && !fill(c); }); };
  // compares the page with its look at rest. '' = as promised
  R.check = function (name) {
    var h = R.hovered(); if (name && h !== R.PLACES[name][1]().closest('td')) return 'the pointer is on ' + (h ? '"' + h.textContent.trim().slice(0, 20) + '"' : 'nothing');
    var want = new Set(R.promised()), bg = R.colour('var(--row-hover, #FFFACD)'), bad = [], ink = /^theme-(dark-blue|graphite-brass)$/.test(R.theme) ? R.colour('var(--pnb-row-hover-text)', 'color') : null;
    var say = function (e) { return (e.tagName === 'TR' ? 'row' : 'cell') + ' "' + e.textContent.trim().slice(0, 14) + '"' + (span(e) ? ' (spans ' + e.getAttribute('rowspan') + ')' : ''); };
    ALL.forEach(function (e, i) {
      if (!shown(e)) return;
      var now = R.look(e), p = now.split(' | '), w = R.was[i].split(' | '), text = e.style.color ? w[2] : ink || w[2];
      if (want.has(e)) {
        if (p[0] !== bg) bad.push(say(e) + ' is ' + p[0] + ', not lit in ' + bg);
        else if (w[0] === bg) bad.push(say(e) + ' has the hover colour at rest');
        else if (p[2] !== text) bad.push(say(e) + ': text ' + p[2] + ', not ' + text);
      } else if (e.tagName === 'TR' && h && e === h.parentNode && want.size) { if (p[1] === 'none') bad.push('the row itself has no background'); }
      else if (now !== R.was[i]) bad.push(say(e) + ' changed: ' + w[0] + ' -> ' + p[0] + (w[1] !== p[1] ? ', ' + p[1].slice(0, 30) : '') + (w[2] !== p[2] ? ', text ' + p[2] : ''));
    });
    return bad.length ? bad.length + ' wrong: ' + bad.slice(0, 3).join('; ') : '';
  };
  // the same look with every cell's rules looked up again (a new rule that touches them all and changes nothing): the browser
  // must have kept the page up to date by itself
  var turn = 0; R.stale = function () {
    var a = R.els().map(R.look), t = document.getElementById('rhFresh') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'rhFresh' }));
    t.textContent = '#pivotResultTable tr, #pivotResultTable td { --rh-turn: ' + (++turn) + '; }'; var b = R.els().map(R.look);
    return a.filter(function (x, i) { return x !== b[i]; }).length;
  };
  // after a click has changed the table there is no look at rest: exactly the promised cells have the hover colour
  R.lit = function () {
    var h = R.hovered(), bg = R.colour('var(--row-hover, #FFFACD)'), want = R.promised();
    var lit = Array.from(T.querySelectorAll('tbody td')).filter(function (c) { return shown(c) && getComputedStyle(c).backgroundColor === bg; });
    return { on: h ? h.textContent.trim().slice(0, 20) : '', open: !!h && !closed(h), spans: !!h && span(h), want: want.length, lit: lit.length, right: lit.length === want.length && lit.every(function (c) { return want.indexOf(c) >= 0; }) };
  };
  // ---- the flat table and the grouped view: the row under the pointer lights, its neighbours do not
  R.flatRow = function (sel) { var r = Array.from(document.querySelectorAll(sel + ' tbody tr')).filter(function (x) { return shown(x) && x.cells.length > 3 && x.querySelector('td[data-column]'); })[3]; R.row = r; r.scrollIntoView({ block: 'center' }); var b = Array.from(r.cells).filter(shown)[1].getBoundingClientRect(); return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)]; };
  R.flatLook = function () { var n = function (r) { return Array.from(r.cells).filter(shown).map(function (c) { return getComputedStyle(c).backgroundColor; }); }; return [n(R.row), n(R.row.previousElementSibling), n(R.row.nextElementSibling)]; };
  R.flatCheck = function (rest) {
    var now = R.flatLook(), bg = R.colour('var(--row-hover, #F0E68C)');
    if (!R.row.matches(':hover')) return 'the pointer is not on the row';
    if (rest[0].indexOf(bg) >= 0) return 'the row has the hover colour at rest';
    if (now[0].some(function (c) { return c !== bg; })) return 'the row is not lit: ' + now[0].slice(0, 3).join(', ') + ', not ' + bg;
    return now[1].join() !== rest[1].join() || now[2].join() !== rest[2].join() ? 'a neighbouring row changed' : '';
  };
  // ---- a sort icon that stands in a heading itself sits in the gutter at the heading's right end, centred. The flat table's own,
  // and one each in a breakdown's table and in the change log, which have rules for their icons too
  R.icons = function () {
    var box = document.createElement('div'), bad = [];
    box.innerHTML = ['infobox-drill-table', 'audit-log-table'].map(function (c) { return '<table class="' + c + '"><thead><tr><th>A name <span class="sort-icon">&#9650;&#9660;</span></th></tr></thead></table>'; }).join('');
    document.body.appendChild(box); var all = Array.from(document.querySelectorAll('th > .sort-icon')).filter(shown);
    all.forEach(function (i) {
      var s = getComputedStyle(i), b = i.getBoundingClientRect(), h = i.parentNode.getBoundingClientRect(), off = Math.abs(b.top + b.bottom - h.top - h.bottom) / 2, gap = h.right - b.right;
      if (s.position !== 'absolute' || s.right !== '9px' || s.marginLeft !== '0px' || off > 1.5 || gap < 8 || gap > 12)
        bad.push(i.closest('table').className + ' "' + i.parentNode.textContent.trim().slice(0, 12) + '": ' + [s.position, 'right ' + s.right, 'margin ' + s.marginLeft, 'off ' + off.toFixed(1), 'gap ' + gap.toFixed(1)].join(', '));
    });
    box.remove(); return [all.length, bad.length, bad.slice(0, 2).join(' | ')];
  };
  return R;
})();
1;
