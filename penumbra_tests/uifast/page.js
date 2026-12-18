// uifast, the half that runs in the page: which lookups make the browser go through every row, and the old answers to compare with.
window.UF = (function () {
  var U = {}, D = document, body_ = function () { var t = D.getElementById('resultsTable'); return t && t.tBodies[0]; };

  // ---- a lookup that goes through the rows ------------------------------------------------------------------------------------
  // What the browser does (Chrome and Edge, SelectorQuery): ONE selector with an id looks inside that element only, or at it alone when the id
  // is in the last part; ONE selector with a class passes over every branch of the page that has no such class (it keeps a short note of them;
  // measured: 0.1 ms on 24,000 rows). A list with a comma (20 ms), a tag or a name="..." (6 ms), getElementsByClassName and
  // getElementsByTagName (6 ms) go through everything under the element they are asked of.
  function parts(sel, at) {   // split at `at` outside brackets and strings
    var out = [], cur = '', d = 0, q = '', i, c;
    for (i = 0; i < sel.length; i++) {
      c = sel[i];
      if (q) { if (c === '\\') { cur += c + (sel[++i] || ''); continue; } if (c === q) q = ''; }
      else if (c === '"' || c === "'") q = c;
      else if (c === '(' || c === '[') d++;
      else if (c === ')' || c === ']') d--;
      else if (!d && at.test(c)) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur); return out.map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function rowHas(x) { return [0, 1, 2].some(function (i) { var r = body_().rows[i], q = x.charAt(0) === '[' ? x + ']' : x; return r && (r.matches(q) || r.querySelector(q)); }); }
  function narrow(sel) {
    if (parts(sel, /,/).length > 1) return false;
    var cls = sel.replace(/\[[^\]]*\]|\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '').match(/\.-?[A-Za-z_][\w-]*/g) || [], att = sel.match(/\[data-[\w-]+/g) || [];
    if (cls.concat(att).some(function (x) { return !rowHas(x); })) return true;      // a class or a data-... that no row has
    var ps = parts(sel.replace(/\s*([>+~])\s*/g, ' $1 '), /[\s>+~]/), i, m, e;
    for (i = ps.length - 1; i >= 0; i--) {
      m = /#((?:[\w-]|\\.)+)/.exec(ps[i].replace(/\[[^\]]*\]|\([^()]*(?:\([^()]*\)[^()]*)*\)/g, ''));
      if (!m) continue;
      if (i === ps.length - 1) return true;
      e = D.getElementById(m[1].replace(/\\/g, ''));
      return !e || !e.contains(body_());
    }
    return false;
  }
  var L = { on: false, deep: 0, list: [] };
  function wrap(proto, name, kind) {
    var old = proto[name];
    proto[name] = function (sel) {
      if (!L.on || L.deep) return old.apply(this, arguments);
      var b = body_(), r, wide = b && this.contains(b) && this !== b.ownerDocument.defaultView;
      L.deep++;
      try { r = old.apply(this, arguments); } finally { L.deep--; }
      if (!wide || (kind !== 'live' && narrow(String(sel)))) return r;
      if (kind === 'one' && r && !(r.compareDocumentPosition(b) & 2) && r !== b && !r.contains(b) && (r.compareDocumentPosition(b) & 4)) return r;   // found before the rows
      if (kind === 'one' && r && (r.contains(b) || (b.rows[0] && b.rows[0].contains(r)))) return r;                        // round them, or in the first
      var at = (new Error().stack || '').split('\n').slice(2).filter(function (x) { return !/jquery|pipAwareFind|PipAwareInit|page\.js|uf_page/.test(x); }).slice(0, 3)
        .map(function (x) { return x.replace(/^\s*at /, '').replace(/https?:\S*\//, '').replace(/penumbra_/, 'p_'); }).join(' < ');
      L.list.push([(this.nodeType === 9 ? '' : (this.id ? '#' + this.id : this.tagName) + ' ') + name.replace('querySelector', 'qS').replace('getElementsBy', 'gEB') + ' ' + String(sel).slice(0, 120), at]);
      return r;
    };
  }
  U.watch = function () { [Document.prototype, Element.prototype].forEach(function (P) { wrap(P, 'querySelectorAll', 'all'); wrap(P, 'querySelector', 'one'); wrap(P, 'getElementsByClassName', 'live'); wrap(P, 'getElementsByTagName', 'live'); }); return 1; };
  U.go = function () { L.list = []; L.on = true; return 1; };
  U.end = function () { L.on = false; return L.list; };
  U.narrow = narrow;

  // ---- how many selectors jQuery reads anew (its cache), fades started, points asked for -------------------------------------------
  var N = {};
  function count(o, k, name) { var f = o[k]; o[k] = function () { N[name] = (N[name] || 0) + 1; return f.apply(this, arguments); }; for (var p in f) o[k][p] = f[p]; }
  U.counters = function () {
    var pre = jQuery.expr.preFilter; ['ATTR', 'CHILD', 'PSEUDO'].forEach(function (k) { if (pre[k]) count(pre, k, 'read'); });
    ['fadeIn', 'fadeOut', 'fadeTo', 'animate'].forEach(function (k) { count(jQuery.fn, k, 'fade'); });
    count(Document.prototype, 'elementsFromPoint', 'points'); return 1;
  };
  // one row after the other: its number asked for (main.js _pnbLazyRowIndex), its cells looked up, whether it shows
  U.rowWise = function () {
    var one = function (e) { if (e.tagName === 'TR' && e.parentNode === body_()) N.row = (N.row || 0) + 1; }, E = Element.prototype, g = E.getAttribute, q = E.querySelectorAll, o = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent');
    E.getAttribute = function (n) { if (n === 'data-pnb-src-index') one(this); return g.apply(this, arguments); };
    E.querySelectorAll = function () { one(this); return q.apply(this, arguments); };
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get: function () { one(this); return o.get.call(this); } }); return 1;
  };
  U.zero = function () { N = {}; return 1; };
  U.n = function (k) { return N[k] || 0; };

  // ---- :visible, the old way (jQuery's own words) and the app's -------------------------------------------------------------------
  U.visible = function () {
    var old = function (e) { return !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length); }, now = jQuery.expr.pseudos.visible, n = 0, shown = 0, bad = [];
    D.querySelectorAll('*').forEach(function (e) {
      var a = old(e), b = now(e); n++; if (a) shown++;
      if (a !== b) bad.push(e.tagName + '#' + e.id + '.' + String(e.getAttribute('class') || '').slice(0, 60) + ' was ' + a);
    });
    return { n: n, shown: shown, differ: bad.length, some: bad.slice(0, 5) };
  };

  // closed, open and hidden <details>, one inside the other: what stands in a closed one has a size, so jQuery calls it visible
  U.details = function () {
    var d = D.createElement('div'); d.id = 'ufDetails'; var x = '<summary>more</summary><p class="uf-d">text <b>bold</b><svg width="8" height="8"><path d="M0 0h8"/></svg></p>';
    d.innerHTML = '<details>' + x + '<details open>' + x + '</details></details><details open>' + x + '<details>' + x + '</details></details><div style="display: none"><details>' + x + '</details></div><details style="visibility: hidden">' + x + '</details>';
    D.body.appendChild(d); return d.querySelectorAll('.uf-d').length;
  };

  // ---- the quick ways round the rows give what a plain lookup gives ----------------------------------------------------------------
  U.offRows = function (list) {
    var b = body_(), bad = [];
    list.forEach(function (s) {
      var want = [].filter.call(D.querySelectorAll(s), function (e) { return !b.contains(e); }), got = window._pnbOffRows(s);
      if (want.length !== got.length || want.some(function (e, i) { return e !== got[i]; })) bad.push(s + ': ' + want.length + ' / ' + got.length);
    });
    return bad;
  };

  // ---- jQuery's answers and the app's: a second, untouched jQuery asks the same ----------------------------------------------------
  U.second = function () {
    return fetch('jquery-3.7.1.min.js').then(function (r) { return r.text(); }).then(function (t) {
      (0, eval)(t); U.J = window.jQuery.noConflict(true);
      U.J.expr.pseudos.visible = jQuery.expr.pseudos.visible; U.J.expr.pseudos.hidden = jQuery.expr.pseudos.hidden;     // (the part "visible" compares those)
      return U.J !== window.jQuery && U.J.fn.jquery === window.jQuery.fn.jquery;
    });
  };
  U.same = function (list) {
    var bad = [], quick = 0;
    list.forEach(function (s) {
      var a, b, ea = false, eb = false;
      try { a = U.J.find(s, D); } catch (e) { ea = true; }
      try { b = jQuery.find(s, D); } catch (e) { eb = true; }
      try { if (jQuery.find.quick && jQuery.find.quick(s)) { quick++; if (!eb) { b = jQuery(s).get(); var c = jQuery(D).find(s).get(); if (c.length !== b.length || c.some(function (e, i) { return e !== b[i]; })) b = []; } } } catch (e) { eb = true; }     // and through $(), $(document).find()
      if (ea !== eb) bad.push(s + ': an error ' + (ea ? 'before' : 'now'));
      else if (!ea && (a.length !== b.length || a.some(function (e, i) { return e !== b[i]; }))) bad.push(s + ': ' + a.length + ' / ' + b.length);
    });
    return { n: list.length, quick: quick, nbad: bad.length, bad: bad.slice(0, 6) };
  };
  // selectors made up from what stands on this page: classes, ids, tags and names, alone, joined, in lists, with :visible
  U.made = function (n, seed) {
    var x = seed, rnd = function (k) { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 2147483648 * k); };
    var C = {}, I = [], N = {}, T = {}, out = [];
    D.querySelectorAll('*').forEach(function (e) { e.classList.forEach(function (c) { if (/^[\w-]+$/.test(c)) C[c] = 1; }); if (e.id && /^[\w-]+$/.test(e.id)) I.push(e.id); if (e.getAttribute('name')) N[e.getAttribute('name')] = 1; T[e.localName] = 1; });
    C = Object.keys(C); N = Object.keys(N).filter(function (v) { return /^[\w-]+$/.test(v); }); T = Object.keys(T);
    var one = function () { var k = rnd(12); return k < 5 ? '.' + C[rnd(C.length)] : k < 7 ? '#' + I[rnd(I.length)] : k < 8 ? T[rnd(T.length)] : k < 9 ? T[rnd(T.length)] + '.' + C[rnd(C.length)] : k < 10 ? '.' + C[rnd(C.length)] + '.' + C[rnd(C.length)]
      : k < 11 && N.length ? ['input', 'select', 'textarea', 'label'][rnd(4)] + '[name="' + N[rnd(N.length)] + '"]' + (rnd(2) ? ':checked' : '') : '#resultsTable' + [' ', ' > '][rnd(2)] + ['thead', 'tbody', 'tfoot'][rnd(3)] + ['', ' tr', ' > tr', ' > tr:not(.search-hidden)', ' tr:not(.search-hidden)'][rnd(5)]; };
    var joined = function () { var s = one(); for (var k = rnd(3); k > 0; k--) s += [' ', ' > ', ' + ', ' ~ '][rnd(4)] + one(); return s + (rnd(5) === 0 ? ':visible' : ''); };
    while (out.length < n) { var s = rnd(3) ? (rnd(2) ? one() + (rnd(4) ? '' : ':visible') : joined()) : joined(); for (var m = rnd(3) ? 0 : 1 + rnd(3); m > 0; m--) s += (rnd(2) ? ', ' : ',') + joined(); out.push(s); }
    return out;
  };

  // ---- text boxes, lists and forms that come into the page --------------------------------------------------------------------------
  // Each makes the browser's autofill read the whole page a moment later. `came`: as they were at the moment they went in.
  var came = [];
  var typed = function (e) { return e.tagName === 'FORM' || e.tagName === 'SELECT' || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|hidden|file|image|reset|range|color)$/.test(e.type)); };
  var inside = function (n) { return !n || (n.nodeType !== 1 && n.nodeType !== 11) ? [] : (n.nodeType === 1 ? [n] : []).concat([].slice.call(n.querySelectorAll('input, select, textarea, form'))); };
  function note(n, late) {                                            // late: the observer's word, after the script; what a call below saw go in is known
    inside(n).forEach(function (e) {
      if (late && e.__uf) return;
      if (!late) e.__uf = 1;
      if (typed(e)) came.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '.' + String(e.className).split(' ')[0]));
    });
  }
  U.fields = function () {
    ['appendChild', 'insertBefore', 'replaceChild'].forEach(function (k) {
      var f = Node.prototype[k]; Node.prototype[k] = function (n) { if (this.isConnected) note(n); return f.apply(this, arguments); };
    });
    ['append', 'prepend', 'before', 'after', 'replaceWith'].forEach(function (k) {
      var f = Element.prototype[k]; Element.prototype[k] = function () { if (this.isConnected) [].forEach.call(arguments, function (n) { if (n && n.nodeType) note(n); }); return f.apply(this, arguments); };
    });
    new MutationObserver(function (l) {                              // written with innerHTML, insertAdjacentHTML
      l.forEach(function (m) { m.addedNodes.forEach(function (n) { note(n, true); }); });
      l.forEach(function (m) { m.addedNodes.forEach(function (n) { inside(n).forEach(function (e) { delete e.__uf; }); }); });
    }).observe(D.documentElement, { childList: true, subtree: true });
    return 1;
  };
  U.came = function () { var c = came; came = []; return c; };
  // Quick actions' module put off (a page opened with state ufLate): the stand-in box of penumbra_palette_boot.js stays until UF.late()
  var put = null;
  if (window.__PV && __PV.state && __PV.state.ufLate) {
    var into = D.head.appendChild;
    D.head.appendChild = function (n) { if (n && n.tagName === 'SCRIPT' && /penumbra_palette\.js/.test(n.src)) { put = n; return n; } return into.call(D.head, n); };
    U.late = function () { if (!put) return false; into.call(D.head, put); put = null; return true; };
  }

  // ---- where things are ---------------------------------------------------------------------------------------------------------------
  U.geo = function () {
    var R = function (e) { if (!e) return null; var b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    var w = D.getElementById('results-wrapper').getBoundingClientRect(), rows = [].filter.call(body_().children, function (r) { return r.style.display !== 'none'; }).slice(0, 400);
    var seen = rows.filter(function (r) { var b = r.getBoundingClientRect(); return b.top > 300 && b.bottom < Math.min(innerHeight - 40, w.bottom); });
    return { rows: seen.slice(0, 14).map(R), ths: [].map.call(D.querySelectorAll('#tableHeader th'), R).slice(0, 8), next: R(D.getElementById('nextPageBtn')), box: R(D.getElementById('tableSearch')), wrap: R(D.getElementById('results-wrapper')) };
  };
  // ---- the two pages the app fetches at a first opening --------------------------------------------------------------------------------
  // the filter builder: its own page without the PHP (rig.py puts it beside this one); help: a stand-in, nothing here reads it
  (function () {
    var was = jQuery.ajax, ok = { status: 200, getResponseHeader: function () { return null; } };
    jQuery.ajax = function (a, b) {
      var o = typeof a === 'string' ? jQuery.extend({ url: a }, b || {}) : a, m = /^(help_content|search_builder_content)\.php/.exec(String(o.url)), d = jQuery.Deferred();
      if (!m) return was.apply(this, arguments);
      (m[1] === 'help_content' ? Promise.resolve('<div id="searchHelpLightbox" class="help-lightbox" style="display: none;"></div>') : fetch('search_builder_content.part.html').then(function (r) { return r.text(); }))
        .then(function (t) { if (o.success) o.success(t, 'success', ok); d.resolve(t, 'success', ok); });
      return d.promise();
    };
  })();
  return U;
})();
