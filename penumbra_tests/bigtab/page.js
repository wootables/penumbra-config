// bigtab suite - page half (2026-12-08): what is on screen, what of it is pinned to the window, and the ways a reader changes a table
(function () {
  var D = document, B = D.body, TABLES = '#resultsTable, #groupedResultsContainer .group-content > table, #pivotResultTable';
  var rects = Element.prototype.getClientRects, styles = window.getComputedStyle;   // the browser's own: watch() hooks the page's
  function all(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function shown(el) { return rects.call(el).length > 0; }
  function cls() { return ['big', 'long'].filter(function (k) { return B.classList.contains('pnb-' + k + '-table'); }).join('+') || '-'; }

  // What Chrome goes through at each size lookup: the boxes on screen with a picture fixed to the window. cells / rows: of the tables'
  // bodies; pins: those that are fixed; pics: those that have a picture at all, fixed or not. boxes: every cell, headings and totals too
  function pins() {
    var o = { cls: cls(), boxes: 0, cells: 0, cellPins: 0, cellPics: 0, rows: 0, rowPins: 0, tablePins: 0, pagePins: 0 };
    all('body, body *').forEach(function (el) {
      if (!shown(el)) return;
      var cs = styles(el), pic = cs.backgroundImage !== 'none', pin = pic && cs.backgroundAttachment.indexOf('fixed') >= 0, t = el.closest('table'), cell = /^T[DH]$/.test(el.tagName);
      if (pin) o.pagePins++;
      if (!t || !t.matches(TABLES)) return;
      if (pin) o.tablePins++;
      if (cell) o.boxes++;
      if (!el.closest('tbody')) return;
      if (cell) { o.cells++; if (pin) o.cellPins++; if (pic) o.cellPics++; }
      if (el.tagName === 'TR') { o.rows++; if (pin) o.rowPins++; }
    });
    return o;
  }

  // Microseconds for one size lookup, the best of five rounds
  function cost(k) {
    var x = 0, best = 1e9, i, r, t;
    B.offsetWidth;
    for (r = 0; r < 5; r++) { t = performance.now(); for (i = 0; i < k; i++) x += B.offsetWidth; best = Math.min(best, (performance.now() - t) * 1000 / k); }
    return +best.toFixed(2);
  }

  // From now on every size the page's scripts ask for. late: asked while more than so many cells were on screen without the class (each such
  // question is dear: the class has to be there first). own: asked by the count itself. Counting at each question takes a while: 4 s at most
  var seen = null;
  function ask(what) {
    if (!seen || seen.busy || seen.ms > 4000) return;
    var t0 = performance.now();
    seen.n++; seen.busy = true;
    try {
      var st = String(new Error().stack).split('\n').slice(3).map(function (l) { return l.trim().replace(/^at /, '').replace(/ \(.*$/, ''); });
      if (st.some(function (l) { return /^_pnb(Big|Add|Shown)/.test(l); })) seen.own.push(what + ': ' + st.slice(0, 3).join(' < '));
      if (!B.classList.contains('pnb-big-table')) {
        var n = 0;
        all(TABLES).forEach(function (t) { if (shown(t)) n += all(':scope > tbody > tr', t).filter(shown).length * all(':scope > thead > tr:last-child > th', t).filter(shown).length; });
        if (n > seen.over) seen.late.push(what + ' with ' + n + ' cells: ' + st.slice(0, 3).join(' < '));
      }
    } finally { seen.busy = false; seen.ms += performance.now() - t0; }
  }
  function hook(proto, name) {
    var d = Object.getOwnPropertyDescriptor(proto, name);
    if (d.get) Object.defineProperty(proto, name, { configurable: true, enumerable: d.enumerable, set: d.set, get: function () { ask(name); return d.get.call(this); } });
    else proto[name] = function () { ask(name); return d.value.apply(this, arguments); };
  }
  function watch(over) {
    if (!seen) {
      ['offsetWidth', 'offsetHeight', 'offsetTop', 'offsetLeft', 'offsetParent', 'innerText'].forEach(function (k) { hook(HTMLElement.prototype, k); });
      ['clientWidth', 'clientHeight', 'scrollWidth', 'scrollHeight', 'scrollTop', 'scrollLeft', 'getBoundingClientRect', 'getClientRects',
        'checkVisibility'].forEach(function (k) { hook(Element.prototype, k); });   // (2026-12-28, faultfix4) :visible asks this way since uifast: it works out every cell's style, so the class has to be there before it too
      window.getComputedStyle = function () { ask('getComputedStyle'); return styles.apply(window, arguments); };
    }
    seen = { over: over, n: 0, ms: 0, late: [], own: [], busy: false };
    return true;
  }

  function change(id, v) { var s = D.getElementById(id); s.value = v; if (s.value !== v) throw new Error('#' + id + ' has no ' + v); window.jQuery(s).trigger('change'); }
  function head(i) { return all('#groupedResultsContainer .group-header')[i]; }
  function box() { return D.getElementById('results-wrapper') || D.querySelector('.pnb-gl-sel > .group-content') || D.scrollingElement; }

  window.BT = {
    cls: cls, pins: pins, cost: cost, watch: watch,
    seen: function () { return { n: seen.n, ms: Math.round(seen.ms), late: seen.late.slice(0, 3), own: seen.own.slice(0, 3) }; },
    // the state a check asks for, on the page as it is (what the app would not do by itself)
    put: function (big, lng) { B.classList.toggle('pnb-big-table', big); B.classList.toggle('pnb-long-table', !!lng); return cls(); },
    look: function (id) {      // the page in a theme, nothing saved: the classes and attributes the app gives the body
      var t = window.PENUMBRA_THEMES[id];
      window.PENUMBRA_THEME_IDS.forEach(function (x) { B.classList.remove(x); });
      if (id !== 'theme-default') B.classList.add(id);
      B.setAttribute('data-theme', id); B.classList.toggle('is-dark', !!t.isDark); B.classList.toggle('registry-theme', !!t.modern);
      return id;
    },
    style: function (text) { var s = D.getElementById('btStyle') || D.head.appendChild(D.createElement('style')); s.id = 'btStyle'; s.textContent = text; return true; },
    cells: function (col, fn) { all('#resultsTable > tbody > tr > td:nth-child(' + col + ')').forEach(fn); return true; },
    // the ways a reader changes the table
    rows: function (v) { change('rowsPerPageSelector', v); },
    page: function (which) { D.getElementById(which + 'PageBtn').click(); },
    cols: function (k) { var m = window.Penumbra.headerMenu, l = m.layout(); l.cols.forEach(function (c, i) { c.visible = i < k; }); m.applyLayout(l); },
    freeze: function (k) { window.Penumbra.flatFreeze.set(0, k); },
    empty: function (on) { window.Penumbra.naCols.set(on ? 'blank' : null); },
    group: function (i) { var fx = window.jQuery.fx, was = fx.off; fx.off = false; head(i).click(); fx.off = was; return cls(); },      // what the body says right after the click, the group still sliding (the links page slides nothing)
    click: function (id) { D.getElementById(id).click(); },
    showAll: function () { var b = all('.pnb-gcap-bar button, .pnb-gcap-bar a').filter(shown); b[b.length - 1].click(); },
    perGroup: function (v) { var s = D.getElementById('pnbGcapRowsSel'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); },
    pick: function (i) { all('#pnbGroupList .pnb-gl-item')[i].click(); },
    theme: function (id) { var s = D.getElementById('spThemeSelector'); if (!all('option', s).some(function (o) { return o.value === id; })) s.add(new Option(id, id)); change('spThemeSelector', id); },
    scroll: function (down, side) { var b = box(); if (down !== null) { b.scrollTop = down; if (b !== D.scrollingElement) window.scrollTo(0, down); } if (side) b.scrollLeft = side; },
    // places for the mouse: on the first of these boxes that is well inside the window; in the middle of the table's window
    over: function (sel) { var r = all(sel).map(function (el) { return rects.call(el)[0]; }).filter(function (b) { return b && b.top > 300 && b.bottom < innerHeight - 60 && b.right < innerWidth; })[0]; return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; },
    mid: function () { var r = rects.call(all(TABLES).filter(shown)[0])[0]; return [Math.round(Math.max(r.left, 0) + 420), Math.round(Math.min(Math.max(r.top, 120) + 330, innerHeight - 60))]; }
  };
  if (window.__PV.watch) watch(window.__PV.watch);
})();
