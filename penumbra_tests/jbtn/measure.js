// What a button's words and signs stand on, and how well they read there: at rest, with the pointer on another cell of their row, with the pointer on
// their row, under the pointer, with the keyboard's focus (the pointer elsewhere, and on the same row) and pressed, on every theme. Words need 4.5:1, signs and large words 3:1; what has
// the focus is drawn at full strength, or its ring would fade.
// The pseudo-classes are made to answer to classes too (.is-H hover, .is-F focus, .is-W focus-within, .is-A pressed): same weight, same place.
(function () {
  window.ERR = window.ERR || [];
  var cv = document.createElement('canvas'); cv.width = cv.height = 1; var cx = cv.getContext('2d', { willReadFrequently: true });
  function rgba(c) { var m = /^rgba?\(([^)]+)\)$/.exec(c); if (m) { var p = m[1].split(/[ ,\/]+/).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb ([^)]+)\)$/.exec(c); if (m) { var q = m[1].split(/[ \/]+/).map(Number); return [q[0] * 255, q[1] * 255, q[2] * 255, q.length > 3 ? q[3] : 1]; }
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); var d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
  function over(a, b) { var al = a[3] + b[3] * (1 - a[3]); if (!al) return [0, 0, 0, 0]; return [0, 1, 2].map(function (i) { return (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / al; }).concat(al); }
  function lum(c) { var f = [0, 1, 2].map(function (i) { var v = c[i] / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function hex(c) { return '#' + [0, 1, 2].map(function (i) { return ('0' + Math.round(c[i]).toString(16)).slice(-2); }).join(''); }
  function name(e) { return (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).filter(function (c) { return !/^is-[HFWA]$/.test(c); }).slice(0, 4).join('.') : '')); }
  var MAP = [[/:hover(?![\w-])/g, ':is(:hover,.is-H)'], [/:focus-visible/g, ':is(:focus-visible,.is-F)'], [/:focus-within/g, ':is(:focus-within,.is-W)'], [/:focus(?![\w-])/g, ':is(:focus,.is-F)'], [/:active(?![\w-])/g, ':is(:active,.is-A)']];
  window.pseudoReady = function () {
    var n = 0;
    [].forEach.call(document.styleSheets, function (sh) {
      var rs; try { rs = sh.cssRules; } catch (e) { ERR.push('a style sheet that cannot be read: ' + sh.href); return; }
      (function walk(rs) { for (var i = 0; i < rs.length; i++) { var r = rs[i];
        if (r.media && /hover:\s*none|pointer:\s*coarse/.test(r.media.mediaText)) { r.media.mediaText = 'not all'; continue; }   // this Edge has no mouse
        if (r.selectorText && /:(hover|focus|active)/.test(r.selectorText)) { var s = r.selectorText, was = s; MAP.forEach(function (m) { s = s.replace(m[0], m[1]); }); r.selectorText = s; if (r.selectorText === was) ERR.push('a rule that did not take the class: ' + was.slice(0, 120)); else n++; }
        if (r.cssRules && r.cssRules.length) walk(r.cssRules);
      } })(rs);
    });
    if (n < 400) ERR.push('only ' + n + ' rules for the pointer and the keyboard');
    var st = document.createElement('style'); st.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'; document.head.appendChild(st);
    return n;
  };
  window.THEMES = Object.keys(window.PENUMBRA_THEMES || {}).map(function (t) { return t.replace(/^theme-/, ''); });
  function want() { return window.Q && Q.get('themes') ? Q.get('themes').split(',') : THEMES; }
  window.setTheme = function (t) {
    t = 'theme-' + t; var b = document.body, row = PENUMBRA_THEMES[t]; if (!row) { ERR.push('no theme ' + t); return; }
    [].slice.call(b.classList).forEach(function (c) { if (/^theme-/.test(c)) b.classList.remove(c); });
    if (t !== 'theme-default') b.classList.add(t); b.setAttribute('data-theme', t);
    b.classList.toggle('is-dark', !!row.isDark); document.documentElement.classList.toggle('pnb-root-dark', !!row.isDark); b.classList.toggle('registry-theme', !!row.modern);
  };
  var STOP = /(rgba?\([^)]*\)|color\(srgb[^)]*\)|oklab\([^)]*\)|oklch\([^)]*\)|#[0-9a-f]{3,8})/gi;
  // what lies behind an element's words: every colour of a gradient among it
  function grounds(el) {
    var st = [];
    for (var e = el; e; e = e.parentElement) {
      var c = getComputedStyle(e), bi = c.backgroundImage, b = rgba(c.backgroundColor), layer = [b];
      if (bi !== 'none' && bi.indexOf('gradient') >= 0) { var g = (bi.match(STOP) || []).map(rgba); if (g.length) layer = g.map(function (x) { return over(x, b); }); }
      st.push(layer); if (layer.every(function (x) { return x[3] >= 0.999; })) break;
    }
    var outs = [[255, 255, 255, 1]];
    for (var i = st.length - 1; i >= 0; i--) { var nx = []; st[i].forEach(function (x) { outs.forEach(function (o) { nx.push(over(x, o)); }); }); outs = nx.slice(0, 40); }
    return outs;
  }
  function opac(el) { var o = 1; for (var e = el; e && e !== document.body; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; }
  function worst(col, gs, op) { var lo = 99, hit = null; gs.forEach(function (b) { var s = over([col[0], col[1], col[2], col[3] * op], b), r = ratio(s, b); if (r < lo) { lo = r; hit = [hex(s), hex(b)]; } }); return [Math.round(lo * 100) / 100].concat(hit); }
  function shown(e) { var c = getComputedStyle(e); return !!e.getClientRects().length && c.visibility !== 'hidden' && !e.closest('.sr-only'); }
  // the parts of a button that say something: its words, its signs, what ::before and ::after say
  function parts(el) {
    var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, seen = [];
    while ((n = w.nextNode())) { var p = n.parentElement, t = n.nodeValue.trim(); if (!t || seen.indexOf(p) >= 0 || /^(STYLE|SCRIPT|OPTION)$/.test(p.tagName)) continue; seen.push(p); if (shown(p)) out.push({ el: p, txt: t.slice(0, 30), sign: /^[^\w]{1,2}$/.test(t) }); }
    [].forEach.call(el.querySelectorAll('svg'), function (s) { if (shown(s)) out.push({ el: s, txt: 'svg', svg: true }); });
    if (/^(INPUT|SELECT)$/.test(el.tagName)) out.push({ el: el, txt: (el.value || '').slice(0, 30) });
    [el].concat([].slice.call(el.querySelectorAll('*'))).forEach(function (x) { if (!shown(x) || x.closest('svg')) return; ['::before', '::after'].forEach(function (q) { var c = getComputedStyle(x, q).content, t = /^"/.test(c) ? c.replace(/^"|"$/g, '').trim() : ''; if (/\w/.test(t)) out.push({ el: x, ps: q, txt: t.slice(0, 30) }); }); });
    return out;
  }
  function ink(p) { if (!p.svg) return rgba(getComputedStyle(p.el, p.ps || null).color); var s = p.el.querySelector('path,circle,rect,line,polyline,polygon,use') || p.el, c = getComputedStyle(s), f = c.stroke !== 'none' ? c.stroke : c.fill; return rgba(f === 'none' || /^url/.test(f) ? getComputedStyle(p.el).color : f); }
  function faint(p) { return opac(p.el) * (p.ps ? parseFloat(getComputedStyle(p.el, p.ps).opacity) : 1); }
  function bar(p) { var c = getComputedStyle(p.el, p.ps || null), px = parseFloat(c.fontSize); return p.svg || p.sign || px >= 24 || (px >= 18.66 && +c.fontWeight >= 700) ? 3 : 4.5; }
  window.BTN_SEL = 'button, [role="button"], [role="tab"], [role^="menuitem"], input[type="button"], input[type="submit"], label.journal-attach-btn, label.jf-btn, a.journal-attach-chip, a[class*="btn"], label.journal-private-toggle, .journal-mention-chip';
  function mark(el, cls, up, on) { cls.forEach(function (c) { el.classList.toggle(c, on); }); for (var e = el.parentElement; e && e !== document.body; e = e.parentElement) up.forEach(function (c) { e.classList.toggle(c, on); }); }
  var ST = { rest: [[], []], row: [[], ['is-H']], hover: [['is-H'], ['is-H']], focus: [['is-F', 'is-W'], ['is-W']], both: [['is-F', 'is-W'], ['is-H', 'is-W']], press: [['is-H', 'is-A', 'is-F', 'is-W'], ['is-H', 'is-A', 'is-W']] };
  function ring(b, s) { return s === 'focus' || s === 'both' ? Math.round(opac(b) * 100) / 100 : 1; }
  function off(b) { return !!b.closest(':disabled,[aria-disabled=true]'); }
  // m=mBtn: every kind of button of a screen; a flaw is [theme, state, button, part, words, ratio, ink, ground, bar]
  window.mBtn = function (rootSel) {
    pseudoReady(); var seen = {}, list = [], low = [], n = 0, only = Q.get('only');
    [].forEach.call(document.querySelector(rootSel || 'body').querySelectorAll(BTN_SEL), function (b) {
      if (!shown(b) || b.closest('#behind') || (only && !b.matches(only))) return; var r = b.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      var ps = parts(b), k = [name(b), ps.map(function (p) { return p.el === b ? '' : name(p.el); }).join(), ['aria-pressed', 'aria-expanded', 'aria-selected', 'aria-disabled'].map(function (a) { return b.getAttribute(a) || ''; }).join(), b.disabled, b.parentElement ? name(b.parentElement) : ''].join('|');
      if (!seen[k]) { seen[k] = 1; list.push({ el: b, n: name(b), off: off(b), ps: ps }); } });
    want().forEach(function (t) { setTheme(t); Object.keys(ST).forEach(function (s) {
      list.forEach(function (x) { mark(x.el, ST[s][0], ST[s][1], true); });
      list.forEach(function (x) { if (x.off && s !== 'rest' && s !== 'hover') return; var g = ring(x.el, s); if (g < 1) low.push([t, s, x.n, 'ring', 'at ' + Math.round(g * 100) + ' %', g, '', '', 1]);
        x.ps.forEach(function (p) {
        var c = ink(p), op = faint(p); if (!c[3] || op < 0.05) return;   // the tick of a box not ticked; what comes only with the pointer on its row
        var v = worst(c, grounds(p.el), op); n++; if (v[0] < bar(p)) low.push([t, s, x.n + (x.off ? ' (off)' : ''), (p.el === x.el ? '' : name(p.el)) + (p.ps || ''), p.txt, v[0], v[1], v[2], bar(p)]); }); });
      list.forEach(function (x) { mark(x.el, ST[s][0], ST[s][1], false); });
    }); });
    return { kinds: list.map(function (x) { return x.n; }), n: n, low: low };
  };
  // m=mLine: the other words of a line, at rest and with the pointer on it
  window.mLine = function () {
    pseudoReady(); var low = [], n = 0, L = [].filter.call(document.querySelectorAll('.journal-note, .journal-rownote-item, .jf-item, .jhist-row, .jhist-item, .journal-reply-banner, .journal-attach-pill, .pnb-sharednote'), shown).slice(0, 12);
    want().forEach(function (t) { setTheme(t); ['rest', 'row'].forEach(function (s) { L.forEach(function (x) { mark(x, ['is-H'], ['is-H'], s === 'row'); }); L.forEach(function (x) { var w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), k;
      while ((k = w.nextNode())) { var e = k.parentElement; if (!k.nodeValue.trim() || e.closest('button,a,select,textarea,script,style') || !shown(e)) continue; var c = rgba(getComputedStyle(e).color), op = opac(e); if (!c[3] || op < 0.05) continue; var v = worst(c, grounds(e), op); n++; if (v[0] < 4.5) low.push([t, s, name(e), '', k.nodeValue.trim().slice(0, 30), v[0], v[1], v[2], 4.5]); } }); }); });
    return { kinds: L.map(name), n: n, low: low };
  };
  // m=mRead: all that is written in a thing, also in a box that is switched off, at rest
  window.mRead = function (rootSel) {
    pseudoReady(); var low = [], n = 0, kinds = {}, P = [];
    [].forEach.call(document.querySelectorAll(rootSel), function (x) { if (!shown(x)) return;
      [].forEach.call(x.querySelectorAll('input, select, textarea'), function (e) { if (shown(e) && !/^(checkbox|radio)$/.test(e.type) && String(e.value).trim()) P.push([e, e.value]); });
      var w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), k; while ((k = w.nextNode())) { var p = k.parentElement; if (k.nodeValue.trim() && !p.closest('button,select,textarea,script,style') && shown(p)) P.push([p, k.nodeValue.trim()]); } });
    want().forEach(function (t) { setTheme(t); P.forEach(function (p) { var c = rgba(getComputedStyle(p[0]).color), v = worst(c, grounds(p[0]), opac(p[0])); n++; kinds[name(p[0])] = 1; if (v[0] < 4.5) low.push([t, 'rest', name(p[0]), '', String(p[1]).slice(0, 30), v[0], v[1], v[2], 4.5]); }); });
    return { kinds: Object.keys(kinds), n: n, low: low };
  };
  // m=mStill: what stays as it is with the pointer on the thing around it, because nothing lights up there: a file's size in the Files tab, the muted
  // words of a note in a card, the note icon and the arrow in a group's spanning label (the pointer on that row's last cell)
  window.mStill = function () {
    pseudoReady(); var low = [], n = 0, kinds = {}, P = [], all = function (s, r) { return [].filter.call((r || document).querySelectorAll(s), shown); };
    all('.jf-chipline > .journal-attach-chip').slice(0, 3).forEach(function (c) { all('.journal-attach-size', c).forEach(function (e) { P.push([c, e]); }); });
    all('.journal-rownote-inline .journal-rownote-item').slice(0, 4).forEach(function (i) { all('.journal-rownote-when, .journal-rownote-act button', i).forEach(function (e) { P.push([i, e]); }); });
    all('#pivotResultTable td[rowspan]:not([rowspan="1"]) :is(.journal-pvnote-btn, .pivot-collapse-toggle)').forEach(function (e) { P.push([e.closest('tr').lastElementChild, e]); });
    var look = function (e) { var c = getComputedStyle(e); return [hex(rgba(c.color)), hex(rgba(c.backgroundColor)) + '/' + rgba(c.backgroundColor)[3], c.opacity].join(' '); };
    want().forEach(function (t) { setTheme(t); P.forEach(function (p) { var a = look(p[1]); mark(p[0], ['is-H'], ['is-H'], true); var b = look(p[1]); mark(p[0], ['is-H'], ['is-H'], false); n++; kinds[name(p[1])] = 1; if (a !== b) low.push([t, 'row', name(p[1]), '', a + ' -> ' + b, 0, '', '', 0]); }); });
    return { kinds: Object.keys(kinds), n: n, low: low };
  };
  // m=mPost: a note card's Post under the pointer, with the panel's own style sheet (it comes with the panel) and before it was ever there
  window.mPost = function () {
    pseudoReady(); var b = [].filter.call(document.querySelectorAll('.journal-rownote-post'), shown)[0], sh = [].filter.call(document.styleSheets, function (x) { return /penumbra_journal\.css/.test(x.href || ''); })[0], low = [], n = 0;
    if (!b || !sh) { ERR.push('no Post, or no sheet of the panel'); return { kinds: [], n: 0, low: [] }; }
    var look = function () { var c = getComputedStyle(b); return [c.color, c.backgroundColor, c.borderTopColor].join(' '); }; mark(b, ['is-H'], ['is-H'], true);
    want().forEach(function (t) { setTheme(t); var w = look(); sh.disabled = true; var a = look(); sh.disabled = false; n++; if (w !== a) low.push([t, 'hover', name(b), '', 'before the panel: ' + a + ' | after: ' + w, 0, '', '', 0]); });
    return { kinds: [name(b)], n: n, low: low };
  };
  // a sign of a group's band or of a pivot's label, by its level; a label that spans rows apart from one that does not
  function level(b) { if (b.matches('.pivot-collapse-toggle')) return ' level ' + b.getAttribute('data-group-level') + (b.closest('td').rowSpan > 1 ? ' tall' : '');
    var w = b.closest('.group-wrapper'); return b.matches('.group-hide, .group-chevron') && w ? ' level ' + w.getAttribute('data-group-depth') + (w.classList.contains('open') ? '' : ' shut') : ''; }
  // all of it in sight, and not under a scrollbar or a pinned line
  function whole(b, r) { return [r.left + 2, r.right - 2].every(function (x) { return b.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)); }); }
  // for a page that is photographed (table.py): the parts, their ink and where they stand; .is-BARE takes the inks out of the picture
  window.mParts = function (rootSel, only) {
    var seen = {}; window._PB = [];
    [].forEach.call(document.querySelector(rootSel).querySelectorAll(only || BTN_SEL), function (b) { var r = b.getBoundingClientRect(); if (!shown(b) || r.width < 2 || r.height < 2 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth || !whole(b, r)) return;
      var k = name(b) + level(b) + '|' + (b.closest('.group-header') ? 'band' : b.closest('td,th') ? b.closest('td,th').tagName : '') + '|' + b.disabled; seen[k] = (seen[k] || 0) + 1; if (seen[k] > 2) return; b._k = name(b) + level(b); _PB.push(b); });
    return _PB.map(function (b) { return b._k; });
  };
  // beside: the pointer is on the last cell of its row (one that stands there itself, or in no row, is not asked)
  function last(b) { var r = b.closest('tr'), l = r && r.lastElementChild; return l && !l.contains(b) ? l : null; }
  window.mState = function (s) {
    _PB.forEach(function (b) { Object.keys(ST).forEach(function (q) { if (q !== s) mark(b, ST[q][0], ST[q][1], false); }); var l = last(b); if (l) mark(l, ['is-H'], ['is-H'], false); });
    var L = s === 'beside' ? _PB.filter(last) : _PB; L.forEach(function (b) { if (s === 'beside') mark(last(b), ['is-H'], ['is-H'], true); else mark(b, ST[s][0], ST[s][1], true); });
    document.documentElement.classList.remove('is-BARE'); var o = [];
    L.forEach(function (b) { var g = off(b) ? 1 : ring(b, s); if (g < 1) o.push({ b: b._k + (b.closest('.group-header') ? ' [band]' : ''), ring: g }); });
    L.forEach(function (b) { parts(b).forEach(function (p) { var c = ink(p), op = faint(p), r = p.el.getBoundingClientRect(); if (!c[3] || op < 0.05) return;
      if (!p.svg && !p.ps) { var g = document.createRange(); g.selectNodeContents(p.el); var q = g.getBoundingClientRect(); r = { left: Math.max(r.left, q.left), right: Math.min(r.right, q.right), top: Math.max(r.top, q.top), bottom: Math.min(r.bottom, q.bottom) }; }
      if (p.ps) { var sv = p.el.querySelector('svg'); r = { left: sv ? sv.getBoundingClientRect().right + 1 : r.left + 3, right: r.right - 3, top: r.top + 3, bottom: r.bottom - 3 }; }
      if (r.right - r.left < 2 || r.bottom - r.top < 2) return;
      o.push({ b: b._k + (b.closest('.group-header') ? ' [band]' : '') + (off(b) ? ' (off)' : ''), p: (p.el === b ? '' : name(p.el)) + (p.ps || ''), t: p.txt, ink: [c[0], c[1], c[2], c[3] * op], bar: bar(p), r: [r.left, r.top, r.right, r.bottom] }); }); });
    document.documentElement.classList.add('is-BARE'); return o;
  };
})();
