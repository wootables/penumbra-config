  // ---- the history card of a box or a cell, reached by keyboard (2026-12-26, histkeys) ---------------------------------------
  // The move to a box out of sight scrolls the table: that scroll closes the card that is open, and must not stop the next box's;
  // nor may the boxes that slide under a pointer that rests, or away from it. Real keys, a real pointer and a real wheel
  // (pagerun.py sends what __CDPREQ lists): the browser's own enters and leaves are the point here.
  // The same for the toggles' boxes (main.js, HK-box-*) and for a text column's cells (js/penumbra_fields.js, HK-cell-*).
  // Every wait here is counted in steps of 20 ms, not by the clock: a busy PC holds a page for seconds, and the clock runs on.
  async function hkTill(f, steps) { for (var i = 0; i < steps && !f(); i++) await sleep(20); return !!f(); }
  async function cdp(list) { window.__CDPREQ = list; await hkTill(function () { return !window.__CDPREQ; }, 400); }
  async function hkPress(names) {
    var vk = { Tab: 9, ArrowDown: 40, ArrowUp: 38 }, l = [];
    names.forEach(function (n) {
      ['rawKeyDown', 'keyUp'].forEach(function (t) { l.push(['Input.dispatchKeyEvent', { type: t, key: n, code: n, windowsVirtualKeyCode: vk[n], nativeVirtualKeyCode: vk[n] }]); });
    });
    await cdp(l);
  }
  async function hkPoint(x, y) { await cdp([['Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(x), y: Math.round(y) }]]); await sleep(60); }
  function hkMid(el) { var r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }
  function hkOn(sel, p) { var e = document.elementFromPoint(p.x, p.y); return e && e.closest ? e.closest(sel) : null; }
  var HK = {
    box: { sel: '#resultsTable .journal-toggle-box', id: 'pnbToggleHistPop' },
    cell: { sel: '#resultsTable .journal-field-cell[data-toggle-key="nextstep"]', id: 'pnbFieldHistPop' }
  };
  Object.keys(HK).forEach(function (n) {
    var k = HK[n];
    k.all = function () { return Array.prototype.slice.call(document.querySelectorAll(k.sel)); };
    k.pop = function () { var p = document.getElementById(k.id); return p && getComputedStyle(p).display !== 'none' ? p : null; };
    k.who = function () { var p = k.pop(); return p ? (/row\d+/.exec(p.textContent) || ['loading'])[0] : '-'; };   // whose history is open
    k.row = function (el) { return el ? 'row' + k.all().indexOf(el) : 'none'; };
  });
  // The table alone on the page, a line a row, in a box of h pixels; every history is one change by "row<its row's number>".
  var hkHeld = null;   // {rk, go}: this row's answer waits until go()
  function hkStage() {
    var top = document.getElementById('results-wrapper'), st = document.createElement('style');
    while (top.parentElement !== document.body) top = top.parentElement;
    Array.prototype.forEach.call(document.body.children, function (c) { if (c !== top && c.id !== 'tableSearchContainer' && !/^(SCRIPT|STYLE|LINK)$/.test(c.tagName)) c.style.setProperty('display', 'none', 'important'); });
    st.textContent = '#results-wrapper { height: var(--hk-h, 420px) !important; max-height: none !important; scroll-behavior: auto !important; }'
      + ' #resultsTable td, #resultsTable td * { white-space: nowrap !important; } #resultsTable td { max-width: 260px; overflow: hidden; }';
    document.head.appendChild(st);
    window.scrollTo(0, 0);
    var keys = FX.map(function (r, i) { return keyOf(i); }), a0 = jQuery.ajax;
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {}), m = /action=(toggle|field)_history&/.test(String(o.url || '')) && /[?&]row_key=([^&]*)/.exec(o.url);
      if (!m) return a0.apply(this, arguments);
      var rk = decodeURIComponent(m[1]), n = 'row' + keys.indexOf(rk), d = jQuery.Deferred(), ev = { by: n, at: '2026-10-01 09:00:00', state: 1, bulk: false, from: '', to: 'x' }, evs = [ev];
      if (hkHeld && hkHeld.rk === rk) { for (var i = 0; i < 30; i++) evs.push(ev); hkHeld.go = function () { d.resolve({ status: 'success', events: evs }); }; }
      else setTimeout(function () { d.resolve({ status: 'success', events: evs }); }, 15);
      return d.promise();
    };
  }
  function hkWrap() { return document.getElementById('results-wrapper'); }
  // In a box of h pixels, from the top: the last one in view (a), the next (b), and how far the table scrolls when b gets the focus.
  function hkMove(k, h) {
    var w = hkWrap(), a = -1, all;
    document.documentElement.style.setProperty('--hk-h', h + 'px');
    w.scrollTop = 0; all = k.all();
    var foot = w.getBoundingClientRect().top + w.clientTop + w.clientHeight;
    all.forEach(function (b, i) { if (b.getBoundingClientRect().bottom <= foot) a = i; });
    var b = all[a + 1];
    b.focus(); b.scrollIntoView({ block: 'nearest' });
    var by = w.scrollTop;
    b.blur(); w.scrollTop = 0;
    return { h: h, a: all[a], b: b, by: by };
  }
  // A height for which the pointer on a is on no box of the column once the table has scrolled.
  function hkFind(k) {
    for (var h = 380; h < 480; h += 3) {
      var m = hkMove(k, h), p = m.by && hkMid(m.a);
      if (m.by && !k.all().some(function (x) { var r = x.getBoundingClientRect(); return p.y >= r.top - m.by - 3 && p.y <= r.bottom - m.by + 3; })) return m;
    }
    return null;
  }
  async function hkClear(k) {   // nothing focused, the pointer in the corner, the table at its top, no card
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    await hkPoint(4, 4);
    hkWrap().scrollTop = 0;
    await hkTill(function () { return !HK.box.pop() && !HK.cell.pop(); }, 75); await sleep(120);
  }
  async function hkOpen(k, el) { el.focus({ preventScroll: true }); await hkTill(function () { return k.who() === k.row(el); }, 125); await sleep(60); return k.who() === k.row(el); }
  // Whose history is open from now on; ok: el's comes within 3 s, beside el, and is still there 600 ms later (a card that goes, goes after 320).
  async function hkStays(k, el) {
    var seen = [], last = null, since = 0, i;
    for (i = 0; i < 150 && !(last === k.row(el) && i - since >= 30); i++) {
      var w = k.who();
      if (w !== last) { last = w; since = i; seen.push(i * 20 + ' ms ' + w); }
      await sleep(20);
    }
    var p = k.pop(), q = p ? p.getBoundingClientRect() : null, r = el.getBoundingClientRect();
    var by = !!q && q.top <= r.bottom && q.bottom >= r.top;
    return { ok: last === k.row(el) && i - since >= 30 && by, says: 'wanted ' + k.row(el) + ', open: ' + seen.join(', ') + (q && !by ? ' (at ' + Math.round(q.left) + ',' + Math.round(q.top) + ', not beside it)' : '') };
  }
  async function hkScene(name) {
    var k = HK[name], other = name === 'box' ? HK.cell : HK.box, id = 'HK-' + name + '-', w = hkWrap(), g, r, ok, at, m, n;
    hkStage(); await sleep(300);
    var M = hkFind(k); await sleep(450);
    if (!M) { rec(id + 'ready', false, 'no height puts the next box out of view'); return; }
    var a = M.a, b = M.b, by = M.by, focusOn = function (el) { return document.activeElement === el; };
    var went = function () { return 'focus on ' + k.row(document.activeElement) + ', scrolled ' + Math.round(w.scrollTop) + ' | '; };
    // a box that will be under the point p of its column once the table has scrolled (not the one that gets the focus)
    var foot = w.getBoundingClientRect().top + w.clientTop + w.clientHeight, slides = null;
    k.all().forEach(function (x) { var c = hkMid(x), y = c.y - by; if (x !== b && x !== a && y > w.getBoundingClientRect().top + 110 && y < foot - 60) slides = slides || { el: x, p: { x: c.x, y: y } }; });

    // a pointer that rested there before the page was drawn: its first enter comes from the scroll
    ok = await hkOpen(k, a);
    await hkPress(['ArrowDown']);
    m = hkMid(slides.el);
    slides.el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window, clientX: m.x, clientY: m.y }));
    r = await hkStays(k, b);
    rec(id + 'first', ok && focusOn(b) && w.scrollTop > 0 && r.ok, went() + r.says);

    // the pointer far away
    await hkClear(k); ok = await hkOpen(k, a);
    await hkPress(['ArrowDown']); r = await hkStays(k, b);
    rec(id + 'arrow', ok && focusOn(b) && w.scrollTop > 0 && r.ok, went() + r.says);
    // Tab, through the row's other stops, before the first card has closed
    var stops = Array.prototype.filter.call(document.querySelectorAll('#resultsTable a[href], #resultsTable button, #resultsTable input, #resultsTable select, #resultsTable textarea, #resultsTable [tabindex]'),
      function (x) { return x.tabIndex >= 0 && !x.disabled && x.getClientRects().length > 0; });
    n = stops.indexOf(b) - stops.indexOf(a);
    await hkClear(k); ok = await hkOpen(k, a);
    var tabs = []; for (var i = 0; i < n; i++) tabs.push('Tab');
    await hkPress(tabs); r = await hkStays(k, b);
    rec(id + 'tab', ok && n > 0 && focusOn(b) && w.scrollTop > 0 && r.ok, n + ' Tab, ' + went() + r.says);

    // the pointer rests on the box the focus leaves, as after a click: the box slides away from under it
    await hkClear(k); at = hkMid(a); await hkPoint(at.x, at.y); ok = await hkOpen(k, a);
    await hkPress(['ArrowDown']); r = await hkStays(k, b);
    rec(id + 'rest', ok && focusOn(b) && !hkOn(k.sel, at) && r.ok, went() + r.says);

    // ...or where another box slides under it; then it counts again: moved a little on that box, and moved to another one, and away
    var under = async function () {
      await hkClear(k); await hkPoint(slides.p.x, slides.p.y); await sleep(500);
      var o = await hkOpen(k, a);
      await hkPress(['ArrowDown']); return o;
    };
    ok = await under(); r = await hkStays(k, b);
    rec(id + 'under', ok && focusOn(b) && hkOn(k.sel, slides.p) === slides.el && r.ok, went() + 'under the pointer ' + k.row(hkOn(k.sel, slides.p)) + ' | ' + r.says);
    await hkPoint(slides.p.x + 3, slides.p.y); r = await hkStays(k, slides.el);
    rec(id + 'nudge', focusOn(b) && r.ok, 'moved by 3 pixels on ' + k.row(slides.el) + ' | ' + r.says);
    // from then on a table that scrolls by itself changes the box under the pointer, as with no key at all (the first scroll closes the
    // card and stops what the pointer asked for, as ever; the second one finds none open)
    var rowH = k.all()[2].getBoundingClientRect().top - k.all()[1].getBoundingClientRect().top;
    w.scrollTop += rowH; await sleep(120); w.scrollTop += rowH; await sleep(60);
    m = hkOn(k.sel, slides.p); r = m ? await hkStays(k, m) : { ok: false, says: 'no box under the pointer' };
    rec(id + 'after', focusOn(b) && m !== slides.el && r.ok, went() + 'under the pointer ' + k.row(m) + ' | ' + r.says);
    ok = await under(); await sleep(700);
    var next = k.all()[k.all().indexOf(slides.el) + 1]; m = hkMid(next);
    await hkPoint(m.x, m.y); r = await hkStays(k, next);
    await hkPoint(4, 4); await sleep(600);
    rec(id + 'moves', ok && r.ok && !k.pop(), 'the pointer to ' + k.row(next) + ' | ' + r.says + ' | the pointer away: ' + k.who());
    // the wheel is the pointer's: the box it brings under the pointer has its history (the open card is closed first, by a pixel: a scroll that
    // finds one open stops what the pointer asked for, as ever)
    ok = await under(); await sleep(700); w.scrollTop += 1; await sleep(120);
    g = k.who(); n = w.scrollTop;
    await cdp([['Input.dispatchMouseEvent', { type: 'mouseWheel', x: slides.p.x, y: slides.p.y, deltaX: 0, deltaY: Math.round(2 * rowH) }]]);
    await hkTill(function () { return w.scrollTop > n + rowH; }, 75); await sleep(100);
    m = hkOn(k.sel, slides.p); r = m ? await hkStays(k, m) : { ok: false, says: 'no box under the pointer' };
    rec(id + 'wheel', ok && g === '-' && w.scrollTop > n + rowH && m !== slides.el && r.ok, 'before ' + g + ', scrolled by ' + Math.round(w.scrollTop - n) + ' | ' + r.says);

    // the pointer rests on the card itself, and the card goes on to the next box
    await hkClear(k); var c = k.all()[2], c2 = k.all()[3];
    ok = await hkOpen(k, c); g = k.pop().getBoundingClientRect(); at = { x: Math.round(g.left + 30), y: Math.round(g.top + 7) };
    await hkPoint(at.x, at.y); await sleep(200);
    ok = ok && !!hkOn('#' + k.id, at);
    await hkPress(['ArrowDown']); r = await hkStays(k, c2);
    rec(id + 'oncard', ok && focusOn(c2) && w.scrollTop === 0 && !hkOn('#' + k.id, at) && r.ok, went() + r.says);
    if (name === 'cell') {   // the last card's answer lands and it grows over the pointer, while the next one is on its way
      await hkClear(k); c = k.all()[4]; c2 = k.all()[5]; hkHeld = { rk: c.getAttribute('data-row-key'), go: null };
      c.focus({ preventScroll: true }); await hkTill(function () { return k.who() === 'loading' && hkHeld.go; }, 125);
      g = k.pop().getBoundingClientRect(); at = { x: Math.round(g.left + 30), y: Math.round(g.bottom + 60) };
      await hkPoint(at.x, at.y); await sleep(200);
      ok = null; c2.addEventListener('focus', function () { setTimeout(function () { hkHeld.go(); setTimeout(function () { ok = !!hkOn('#' + k.id, at); }, 20); }, 60); }, { once: true });
      await hkPress(['ArrowDown']); await hkTill(function () { return ok !== null; }, 125);
      r = await hkStays(k, c2); hkHeld = null;
      rec(id + 'grows', ok && focusOn(c2) && r.ok, 'over the pointer ' + ok + ', ' + went() + r.says);
    }
    // the pointer over the other kind of column: no second card
    await hkClear(k); m = null;
    other.all().forEach(function (x) { var q = hkMid(x); if (x.closest('tr') === slides.el.closest('tr')) m = { el: x, p: { x: q.x, y: q.y - by } }; });
    await hkPoint(m.p.x, m.p.y); await sleep(500);
    ok = await hkOpen(k, a);
    await hkPress(['ArrowDown']); r = await hkStays(k, b);
    rec(id + 'other', ok && focusOn(b) && hkOn(other.sel, m.p) === m.el && !other.pop() && r.ok, went() + 'the other card: ' + other.who() + ' | ' + r.says);

    // as before: a scroll closes the card, and it stays closed; with the focus elsewhere, a box that slides under the pointer has its history
    await hkClear(k); ok = await hkOpen(k, k.all()[3]);
    w.scrollTop = 60; await sleep(120); g = k.who(); await sleep(900);
    rec(id + 'scroll', ok && focusOn(k.all()[3]) && g === '-' && k.who() === '-', 'at once ' + g + ', later ' + k.who());
    await hkClear(k); c = k.all()[3]; at = hkMid(c); await hkPoint(at.x, at.y); ok = await hkTill(function () { return k.who() === k.row(c); }, 125);
    g = null; window.addEventListener('scroll', function () { setTimeout(function () { g = k.who(); }, 0); }, { capture: true, once: true });
    w.scrollTop += rowH; await hkTill(function () { return g !== null; }, 125); await sleep(900);   // (one jump under a card that is open, as Page Down makes: it closes, and
    // none comes up for the next box; Firefox sends the enter after the scroll, and one always has there)
    n = /Firefox/.test(navigator.userAgent) ? 'row4' : '-'; await hkTill(function () { return k.who() === n; }, 125);
    rec(id + 'jump', ok && hkOn(k.sel, at) === k.all()[4] && g === '-' && k.who() === n, 'under the pointer ' + k.row(hkOn(k.sel, at)) + ', at once ' + g + ', later ' + k.who());
    await hkClear(k); await hkPoint(slides.p.x, slides.p.y); await sleep(500);
    document.getElementById('tableSearch').focus(); await hkPress(['ArrowDown']); ok = !k.pop();
    w.scrollTop = by; r = await hkStays(k, slides.el);
    rec(id + 'elsewhere', ok && w.scrollTop === by && r.ok, 'focus on ' + (document.activeElement.id || document.activeElement.tagName) + ' | ' + r.says);
    // Arrow Up, to a box out of view above
    await hkClear(k); c = k.all()[4]; c2 = k.all()[3];
    n = Math.ceil(c2.getBoundingClientRect().bottom - w.getBoundingClientRect().top - w.clientTop) + 2; w.scrollTop = n; await sleep(120);
    ok = Math.abs(w.scrollTop - n) < 2 && await hkOpen(k, c);
    await hkPress(['ArrowUp']); r = await hkStays(k, c2);
    rec(id + 'up', ok && focusOn(c2) && w.scrollTop < n && r.ok, went() + r.says);
    // scrolled on at once (Page Down, End, the wheel; here 60 ms after the box got the focus): it is out of view again, and no card comes up
    // at the window's edge. First out of the table's own box, not of the window
    var host = w; while (host.parentElement !== document.body) host = host.parentElement;
    var onward = function (el, sc, by) { el.addEventListener('focus', function () { setTimeout(function () { sc.scrollTop += by(); }, 60); }, { once: true }); };
    m = hkMove(k, 260); await sleep(450); host.style.setProperty('margin-top', '300px', 'important'); await hkClear(k); ok = await hkOpen(k, m.a);
    onward(m.b, w, function () { return m.b.getBoundingClientRect().bottom - w.getBoundingClientRect().top + 40; });
    await hkPress(['ArrowDown']); await sleep(1000); g = m.b.getBoundingClientRect();
    rec(id + 'onward', ok && focusOn(m.b) && g.bottom <= w.getBoundingClientRect().top && g.top > 0 && k.who() === '-', went() + 'open: ' + k.who());
    // the page itself scrolls, as in a grouped view: the next box's history comes, and with the page scrolled on at once none
    var page = document.scrollingElement;
    document.documentElement.style.setProperty('--hk-h', 'auto'); document.body.style.setProperty('padding-bottom', '3000px', 'important');
    c = k.all()[4]; c2 = k.all()[5];
    host.style.setProperty('margin-top', '0px', 'important');
    host.style.setProperty('margin-top', Math.round(window.innerHeight - c.getBoundingClientRect().bottom - 6) + 'px', 'important');
    await hkClear(k); page.scrollTop = 0; await sleep(120); ok = await hkOpen(k, c) && c2.getBoundingClientRect().top >= window.innerHeight;
    await hkPress(['ArrowDown']); r = await hkStays(k, c2);
    rec(id + 'page', ok && focusOn(c2) && page.scrollTop > 0 && r.ok, 'the page scrolled ' + Math.round(page.scrollTop) + ' | ' + r.says);
    await hkClear(k); page.scrollTop = 0; await sleep(120); ok = await hkOpen(k, c);
    onward(c2, page, function () { return c2.getBoundingClientRect().bottom + 40; });
    await hkPress(['ArrowDown']); await sleep(1000);
    rec(id + 'pageonward', ok && focusOn(c2) && c2.getBoundingClientRect().bottom <= 0 && k.who() === '-', 'the page scrolled ' + Math.round(page.scrollTop) + ' | open: ' + k.who());
    document.documentElement.style.setProperty('--hk-h', M.h + 'px'); document.body.style.removeProperty('padding-bottom'); host.style.removeProperty('margin-top'); page.scrollTop = 0;
    // the rows drawn anew while a history is on its way: no card in the window's corner
    await hkClear(k); c = k.all()[3]; at = hkMid(c); g = null;
    c.addEventListener('mouseenter', function () {
      setTimeout(function () { g = k.who(); Array.prototype.slice.call(document.querySelectorAll('#resultsTable > tbody > tr')).forEach(function (tr) { tr.remove(); }); }, 100);
    }, { once: true });
    await hkPoint(at.x, at.y); await hkTill(function () { return g !== null; }, 125); await sleep(800);
    rec(id + 'gone', g === '-' && !k.pop(), 'before ' + g + ', after ' + (k.pop() ? 'a card at ' + Math.round(k.pop().getBoundingClientRect().left) + ',' + Math.round(k.pop().getBoundingClientRect().top) : 'none'));
  }
  S.text_hkbox = async function () { await hkScene('box'); };
  S.text_hkcell = async function () { await hkScene('cell'); };
