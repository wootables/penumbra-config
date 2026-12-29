  // ---- the second sweep's fixes in js/penumbra_fields.js and main.js's half of them (2026-12-23, ntsweep) -----------------
  // The next answers of the urls re matches: fn(o, n) -> null (as before), { wait: ms } (the real answer, later) or a refusal
  // { after, status, json, text, ts, hdr }. Returns the way back.
  var NT_BEFORE = Object.keys(S);   // the suite's own scenarios (p_fields9.js wraps mine)
  // The page's values are in: a scenario started while they were on their way met a conflict at every save (a busy computer)
  //FIXTURE-BEGIN
      if (S === 'text_regroup') { st.groupBy = 'Next step'; st.visibleColumns = [1, 0, 2, 3, 4]; }
      // the first answer about the marks says nothing of the values' column (the server's own read of it failed)
      if (S === 'textsetup_check') window.__FIELD_READY = null;
  //FIXTURE-END
  async function loadedNow() {
    if (window.Penumbra.fields.loaded()) return;
    window.Penumbra.journalHost.reload({ quiet: true });
    await until(function () { return window.Penumbra.fields.loaded(); }, 5000); await sleep(300);
  }
  function fake(re, fn) {
    var a0 = jQuery.ajax, n = 0;
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
      var r = re.test(String(o.url || '')) ? fn(o, ++n) : null;
      if (!r) return a0.apply(this, arguments);
      if (r.json && r.status === undefined) r.status = 200;
      var d = jQuery.Deferred(), over = false, inner = null;
      var xhr = { status: r.status || 0, statusText: r.ts || 'error', responseText: r.text || (r.json ? JSON.stringify(r.json) : ''), responseJSON: r.json,
                  getResponseHeader: function (h) { return (r.hdr && r.hdr[String(h).toLowerCase()]) || null; } };
      var t = setTimeout(function () {
        if (over) return;
        if (r.wait != null) { inner = a0.call(jQuery, o); inner.then(function () { d.resolve.apply(d, arguments); }, function () { d.reject.apply(d, arguments); }); return; }
        over = true;
        if (r.status === 200 && r.json) { if (o.success) o.success(r.json, 'success', xhr); d.resolve(r.json, 'success', xhr); }
        else { if (o.error) o.error(xhr, r.ts || 'error', ''); d.reject(xhr, r.ts || 'error', ''); }
        if (o.complete) o.complete(xhr, r.ts || 'error');
        if (r.net) $(document).triggerHandler('ajaxError', [xhr, o]);   // the page-wide net hears it, as jQuery's own requests are heard
      }, r.wait != null ? r.wait : (r.after || 20));
      var p = d.promise();
      p.abort = function () { if (over) return; over = true; clearTimeout(t); d.reject({ status: 0, statusText: 'abort', getResponseHeader: function () { return null; } }, 'abort', 'abort'); };
      return p;
    };
    return function () { jQuery.ajax = a0; };
  }
  var SF = /manage_journal\.php\?action=set_field(&|$)/, SFB = /manage_journal\.php\?action=set_fields_bulk/, FHI = /action=field_history/;
  function cards() { return Array.prototype.slice.call(document.querySelectorAll('#action_overlay .pnb-toast-card:not(.pnbt-leave)')); }
  function cardWith(t) { var c = cards(); for (var i = c.length - 1; i >= 0; i--) if (c[i].textContent.indexOf(t) >= 0) return c[i]; return null; }
  function btnsOf(l) { return cards().map(function (c) { return c.querySelector('.pnb-field-anyway'); }).filter(function (b) { return b && b.textContent === l; }); }
  async function noToasts() { xToastsX(); await sleep(260); }
  function sel(b) { clickEl(b); }
  function textOfToast(c) { return c.className + ': ' + c.textContent; }
  function sso() { return document.getElementById('ssoRefreshLightbox'); }
  function histUp() { var h = document.getElementById('pnbFieldHistPop'); return !!h && getComputedStyle(h).display !== 'none'; }
  function act() { return document.activeElement; }
  function isCell(el, fk, rk) { return !!el && el.classList.contains('journal-field-cell') && el.getAttribute('data-toggle-key') === fk && el.getAttribute('data-row-key') === rk; }
  function kd(el, key, extra) { var o = { key: key, bubbles: true, cancelable: true }; for (var k in (extra || {})) o[k] = extra[k]; var e = new KeyboardEvent('keydown', o); el.dispatchEvent(e); return e; }

  // box-2, a11y-1: a text that was not saved is kept for its cell; the sign-in dialog; a box open when it comes
  S.text_kept = async function () {
    var F = window.Penumbra.fields;
    window.__FIELD_FAIL = true;
    await xSaveAs(K[3], 'Typed and refused');
    window.__FIELD_FAIL = false;
    await noToasts();
    var gone = !toastBtn('Edit it again');
    await xOpen(K[3]);
    var v = xIn() ? xIn().value : null, says = xSays();
    rec('NT-kept', gone && v === 'Typed and refused' && /^Not saved yet/.test(says) && xText(xCell(K[3])) === 'Call the PI', JSON.stringify([gone, v, says, xText(xCell(K[3]))]));
    xKeyIf('Escape'); await sleep(80); if (xBox()) { xKeyIf('Escape'); await sleep(80); }
    await xOpen(K[3]);
    rec('NT-kept-dropped', !!xIn() && xIn().value === 'Call the PI', xIn() ? xIn().value : 'no box');
    await lCloseBox();
    // the sign-in ran out under the save: its dialog, then the text again by itself
    var back = fake(SF, function (o, n) { return n === 1 ? { status: 0, net: true } : null; });
    await xOpen(K[5]); xTypeIf('Survives the sign-in'); await sleep(30); xKeyIf('Enter');
    await until(function () { return !!sso(); }, 3000); await sleep(700);
    var open0 = !!xBox(), d0 = !!sso();
    if (sso()) clickEl(document.getElementById('ssoCloseBtn'));
    await until(function () { return !!xBox(); }, 3000); await sleep(100);
    var r = { v: xIn() ? xIn().value : null, focus: act() === xIn(), says: xSays() };
    var n0 = posts();
    xKeyIf('Enter'); await until(function () { return posts() > n0; }, 3000); await sleep(200);
    back();
    rec('NT-signin', d0 && !open0 && r.v === 'Survives the sign-in' && r.focus && xServer(K[5]) === 'Survives the sign-in' && lastPost().prev === 'Call the PI', JSON.stringify([d0, open0, r, lastPost()]));
    // the dialog opened by something else while a box is open: the box steps aside, and is back with its text
    await noToasts();
    await xOpen(K[7]); xTypeIf('Half typed');
    $(document).triggerHandler('ajaxError', [{ status: 0, statusText: 'error', responseText: '', getResponseHeader: function () { return null; } }, { url: 'manage_journal.php?action=toggles' }]);
    await until(function () { return !!sso(); }, 2000); await sleep(100);
    var vis = xBox() ? getComputedStyle(xBox()).visibility + '/' + getComputedStyle(xBox()).display : 'gone', f1 = act() ? act().id : '';
    if (sso()) { var ob = sso().querySelector('.modal-prompt-box'); ob.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); clickEl(ob); }
    await sleep(60);
    if (sso()) clickEl(document.getElementById('ssoCloseBtn'));
    await sleep(700);
    var vis2 = xBox() ? getComputedStyle(xBox()).visibility + '/' + getComputedStyle(xBox()).display : 'gone';
    rec('NT-parked', vis !== 'visible/block' && f1 !== 'pnbTextBoxIn' && vis2 === 'visible/block' && !!xIn() && xIn().value === 'Half typed' && act() === xIn(), JSON.stringify([vis, f1, vis2, xIn() ? xIn().value : null, act() && act().id]));
    await lCloseBox();
  };
  // box-4: two quick edits of one cell; box-11: the same value set by someone else
  S.text_twice = async function () {
    var F = window.Penumbra.fields, st = function () { return [xText(xCell(K[3])), F.valueOf('nextstep', K[3])]; };
    var back = fake(SF, function (o, n) { return { after: 250, status: 500, json: { status: 'error', message: 'No.' } }; });
    F.setField(K[3], 'nextstep', 'Waiting on spnsor'); await sleep(60); F.setField(K[3], 'nextstep', 'Waiting on sponsor');
    await sleep(900); back();
    rec('NT-twice-fail', JSON.stringify(st()) === '["Call the PI","Call the PI"]', JSON.stringify(st()));
    await noToasts(); await lCloseBox();
    back = fake(SF, function (o, n) { return n === 1 ? { after: 250, status: 500, json: { status: 'error', message: 'No.' } } : null; });
    F.setField(K[3], 'nextstep', 'First'); await sleep(60); F.setField(K[3], 'nextstep', 'Second');
    await sleep(700); back();
    rec('NT-twice-second', xServer(K[3]) === 'Second' && lastPost().prev === 'Call the PI' && !/Not saved: since/.test(toastText()) && xText(xCell(K[3])) === 'Second', JSON.stringify([xServer(K[3]), lastPost(), st()]) + toastText().slice(-200));
    await noToasts();
    // (c) reopened while the first save is on its way, and it fails
    back = fake(SF, function (o, n) { return n === 1 ? { after: 500, status: 500, json: { status: 'error', message: 'No.' } } : null; });
    await xOpen(K[3]); xTypeIf('Mended txt'); await sleep(20); xKeyIf('Enter'); await sleep(80);
    await xOpen(K[3]); var inBox = xIn() ? xIn().value : null;
    await sleep(700);
    var says = xSays(), still = xIn() ? xIn().value : null;
    xTypeIf('Mended text'); await sleep(20); xKeyIf('Enter'); await sleep(500); back();
    rec('NT-twice-reopen', xServer(K[3]) === 'Mended text' && lastPost().prev === 'Second' && !/Not saved: since/.test(toastText()), JSON.stringify([inBox, still, says, lastPost(), xServer(K[3])]) + toastText().slice(-200));
    await noToasts();
    // (d) both good: never back to the first on the way
    back = fake(SF, function (o, n) { return { wait: n === 1 ? 200 : 100 }; });
    F.setField(K[1], 'status', 'o2'); await sleep(40); F.setField(K[1], 'status', 'o3');
    var seen = [], t0 = Date.now();
    while (Date.now() - t0 < 800 || (serverVal(K[1]) !== 'o3' && Date.now() - t0 < 6000)) { var tx = flatCellFor(K[1]).textContent.trim(); if (seen[seen.length - 1] !== tx) seen.push(tx); await sleep(10); }
    back();
    rec('NT-twice-good', seen.join('>') === 'Done' && serverVal(K[1]) === 'o3', seen.join('>') + ' ' + serverVal(K[1]));
    await noToasts();
    back = fake(SF, function (o, n) { return n === 1 ? { after: 500, status: 500, json: { status: 'error', message: 'No.' } } : null; });
    var had = serverVal(E5); F.setField(E5, 'status', 'o2'); await sleep(60);
    clickEl(flatCellFor(E5)); await until(function () { return !!menuEl(); }, 2000); await sleep(700);
    var it = menuItem('Done'); if (it) clickEl(it); await sleep(400); back(); closeMenu();
    rec('NT-twice-list', !!it && serverVal(E5) === 'o3' && (lastPost().prev || null) === (had || null) && !/Not saved: since/.test(toastText()), JSON.stringify([had, !!it, serverVal(E5), lastPost()]) + toastText().slice(-200));
    // box-11
    await noToasts();
    window.__J.fields.status[K[7]] = { v: 'o3', by: 'pat', at: '2026-12-23 09:59:00' };
    F.setField(K[7], 'status', 'o3'); await sleep(300);
    var t = toastText();
    rec('NT-same', /Already Done \(set by pat/.test(t) && !/Not saved/.test(t) && !toastBtn('Set Done anyway') && flatCellFor(K[7]).textContent.trim() === 'Done', t.slice(-200));
  };
  // box-10, a11y-5, a11y-11: the cards name their row, at most two Undo cards, a refusal goes ahead, a name is no colour
  S.text_cards_said = async function () {
    var F = window.Penumbra.fields, ks = [K[3], K[5], K[7], E2], max = 0, maxU = 0;
    for (var i = 0; i < 4; i++) {
      await xSaveAs(ks[i], 'Goldberg, gold ' + i); await sleep(60);
      max = Math.max(max, cards().length); maxU = Math.max(maxU, btnsOf('Undo').length);
    }
    await xSaveAs(E2, 'Orange County');
    max = Math.max(max, cards().length); maxU = Math.max(maxU, btnsOf('Undo').length);
    var tx = cards().map(function (c) { return c.textContent; }).join(' | '), parts = function (rk) { return rk.split(/[\u001f|]/); };
    var pinned = document.querySelectorAll('#action_overlay .pnbt-pinned').length, warn = document.querySelectorAll('#action_overlay .pnbt-warn, #action_overlay .pnbt-err').length;
    rec('NT-cards', max <= 3 && maxU === 2 && !pinned && !warn && / for row /.test(tx) && !/on this row/.test(tx), JSON.stringify([max, maxU, pinned, warn, tx]));
    window.__FIELD_FAIL = true;
    F.setField(K[1], 'status', 'o1'); await sleep(200);
    window.__FIELD_FAIL = false;
    rec('NT-cards-fail', !!cardWith('Pick lists need an update'), cards().map(function (c) { return c.className + ': ' + c.textContent; }).join(' | '));
    var full = cards().length, u0 = btnsOf('Undo').length, back = fake(SF, function () { return { status: 500, json: { status: 'error', message: 'The other failure.' } }; });
    F.setField(K10, 'nextstep', 'Never kept'); await sleep(300); back();
    rec('NT-cards-room', full === 3 && u0 === 2 && !!cardWith('The other failure') && btnsOf('Undo').length === 1, JSON.stringify([full, u0, btnsOf('Undo').length]) + cards().map(textOfToast).join(' | '));
    await noToasts();
  };
  // a11y-1: Alt+Shift+N to the newest card's button, Escape back; pressed there, the focus goes to the row's cell
  S.text_keys = async function () {
    await xSaveAs(K[3], 'By keyboard'); await sleep(150);
    var c = xCell(K[3]); c.focus();
    var e1 = kd(c, 'N', { altKey: true, shiftKey: true, code: 'KeyN' }), a1 = act();
    var ok1 = e1.defaultPrevented && !!a1 && a1.textContent === 'Undo' && a1.getAttribute('aria-keyshortcuts') === 'Alt+Shift+N';
    var e2 = kd(a1, 'Escape'), a2 = act();
    rec('NT-key', ok1 && e2.defaultPrevented && a2 === c, JSON.stringify([ok1, e1.defaultPrevented, e2.defaultPrevented, a2 === c, document.contains(c), a2 && a2.getAttribute("data-row-key"), c.getAttribute("data-row-key"), a1 && a1.outerHTML.slice(0, 200), a2 && a2.className]));
    kd(c, 'N', { altKey: true, shiftKey: true, code: 'KeyN' });
    var n0 = posts(), b = act();
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 0 }));
    await sleep(400);
    rec('NT-key-undo', posts() === n0 + 1 && xServer(K[3]) === 'Call the PI' && isCell(act(), 'nextstep', K[3]), JSON.stringify([lastPost(), act() && act().className]));
    await noToasts();
    var e3 = kd(c, 'N', { altKey: true, shiftKey: true, code: 'KeyN' });
    rec('NT-key-none', !e3.defaultPrevented, String(e3.defaultPrevented));
    // the x of a card with no button; the card closing under the focus gives it back
    xCell(K[5]).focus();
    window.__FIELD_FAIL = true; window.Penumbra.fields.setField(K[1], 'status', 'o1'); await sleep(200); window.__FIELD_FAIL = false;
    kd(xCell(K[5]), 'N', { altKey: true, shiftKey: true, code: 'KeyN' });
    var x = act(), isX = x && x.classList.contains('pnb-toast-x');
    if (isX) clickEl(x);
    await sleep(60);
    rec('NT-key-x', isX && isCell(act(), 'nextstep', K[5]), JSON.stringify([isX, act() && act().className]));
    await noToasts();
  };
  // a11y-3, a11y-4, box-5, box-12: the history card
  S.text_histcard = async function () {
    var long = []; for (var i = 0; i < 30; i++) long.push({ by: 'kim', at: '2026-12-17 09:00:00', from: 'Text ' + i, to: 'Text ' + (i + 1), bulk: false });
    window.__HIST_EVENTS = { nextstep: long };
    var c = xCell(K[3]); c.focus(); await until(histUp, 2000); await sleep(150);
    var p = document.getElementById('pnbFieldHistPop'), more = p.querySelector('.pnb-hist-more');
    var d1 = c.getAttribute('aria-describedby'), long1 = p.classList.contains('is-long') && getComputedStyle(more).display !== 'none';
    var e1 = kd(c, 'PageDown'), t1 = p.scrollTop, n = 0;
    while (n++ < 30 && kd(c, 'PageDown').defaultPrevented) await sleep(5);
    await until(function () { return getComputedStyle(more).display === 'none'; }, 1500);   // (histkeys) the scroll event comes with the next frame: 60 ms were too few on a busy PC
    var end = { top: p.scrollTop + p.clientHeight >= p.scrollHeight - 2, line: getComputedStyle(more).display, up: histUp() };
    rec('NT-hist-long', d1 === 'pnbFieldHistPop' && long1 && e1.defaultPrevented && t1 > 0 && end.top && end.line === 'none' && end.up, JSON.stringify([d1, long1, t1, n, end]));
    var e2 = kd(c, 'Escape');
    rec('NT-hist-esc', e2.defaultPrevented && !histUp() && !c.getAttribute('aria-describedby') && act() === c, JSON.stringify([e2.defaultPrevented, histUp()]));
    window.__HIST_EVENTS = null;
    c.blur(); await sleep(400);
    // an answer asked for before a save: asked again
    var asks = 0, evs = function (t) { return { status: 'success', events: [{ by: 'kim', at: '2026-12-17 09:00:00', from: '', to: t, bulk: false }] }; };
    var back = fake(FHI, function (o, n) { asks++; return n === 1 ? { after: 1100, json: evs('The old list') } : { after: 60, json: evs('The new list') }; });
    var c5 = xCell(K[5]); c5.focus(); await sleep(400);
    window.Penumbra.fields.setField(K[5], 'nextstep', 'Changed meanwhile'); await sleep(1400);
    c5 = xCell(K[5]); c5.blur(); await sleep(400); c5.focus(); await sleep(700);
    var hl = document.getElementById('pnbFieldHistPop').textContent;
    rec('NT-hist-late', asks >= 2 && histUp() && /The new list/.test(hl) && !/The old list/.test(hl), 'asked ' + asks + ': ' + hl.slice(0, 200));
    back(); xCell(K[5]).blur(); await sleep(400);
    back = fake(FHI, function (o, n) { return n === 1 ? { status: 500, json: { status: 'error' } } : null; });
    var c7 = xCell(K[7]); c7.focus(); await until(histUp, 2000); await sleep(200);
    var h1 = document.getElementById('pnbFieldHistPop').textContent; c7.blur(); await sleep(400); c7.focus(); await until(histUp, 2000); await sleep(200);
    var h2 = document.getElementById('pnbFieldHistPop').textContent; back(); c7.blur(); await sleep(400);
    rec('NT-hist-fail', /could not be loaded/.test(h1) && !/No changes/.test(h1) && /Email the dept/.test(h2), h1.slice(0, 160) + ' || ' + h2.slice(0, 160));
    // a tap: no card after the box gives the focus back
    var ce = xCell(E2);
    ce.scrollIntoView({ block: 'center' }); await sleep(120);   // (histkeys) a finger taps what is in view; a cell out of view has no card for another reason
    ce.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }));
    clickEl(ce); await until(function () { return !!xBox(); }, 2000); xTypeIf('Tapped'); await sleep(1000);
    var sv = xBox().querySelector('.pnb-textbox-save');
    sv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); clickEl(sv);
    await sleep(700);
    rec('NT-hist-touch', !histUp() && xServer(E2) === 'Tapped' && isCell(act(), 'nextstep', E2), JSON.stringify([histUp(), xServer(E2)]));
    await noToasts();
  };
  // box-9, lookup-11, a11y-6: a click on another cell closes the box; the page's keys stand down
  S.text_elsewhere = async function () {
    var n0 = posts();
    await xOpen(K[3]); xTypeIf('Never saved');
    var pc = flatCellFor(K[3]);
    pc.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); var atDown = !xBox(); clickEl(pc);
    await until(function () { return !!menuEl(); }, 2000); await sleep(60);
    rec('NT-else', atDown && !xBox() && !!menuEl() && posts() === n0, JSON.stringify([atDown, !!xBox(), !!menuEl()]));
    closeMenu(); await sleep(100);
    // the box's own cell: the box goes, and does not open again by the same click
    await xOpen(K[3]); xTypeIf('Again'); var c = xCell(K[3]);
    c.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); clickEl(c); await sleep(200);
    rec('NT-else-own', !xBox() || (xIn() && xIn().value === 'Again'), JSON.stringify([!!xBox(), xIn() && xIn().value]));
    await lCloseBox();
    await xOpen(K[3]);
    var busy = window.Penumbra.findHost && window.Penumbra.findHost.busy ? window.Penumbra.findHost.busy() : null, hh = 0, h0 = document.getElementById('headerToggleHandle');
    var hc = function () { hh++; }; if (h0) h0.addEventListener('click', hc);
    kd(xIn(), 'F2', { keyCode: 113, which: 113 });
    var f2 = !!xBox();
    // a click on the box's blank part keeps the keys in it, and Escape closes it
    var bx = xBox(); bx.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); bx.focus(); clickEl(bx);
    var inBox = bx.contains(act()) || act() === bx;
    kd(act(), 'Escape'); await sleep(100);
    if (h0) h0.removeEventListener('click', hc);
    rec('NT-boxkeys', busy === true && hh === 0 && f2 && inBox && !xBox() && isCell(act(), 'nextstep', K[3]), JSON.stringify([busy, hh, f2, inBox, !!xBox(), act() && act().className]));
    // the focus fell to the page: Escape still closes the box
    await xOpen(K[3]); if (act() && act().blur) act().blur();
    kd(document.body, 'Escape'); await sleep(100);
    rec('NT-boxesc', !xBox(), String(!!xBox()));
    await lCloseBox();
  };
  // box-3: a list left open under a reload; box-6 with x-2: the note about the filter
  S.text_filternote = async function () {
    var F = window.Penumbra.fields;
    var c1 = flatCellFor(K[5]);   // Done
    clickEl(c1); await until(function () { return !!menuItem('Waiting on PI'); }, 2000);
    window.__J.fields.status[K[5]] = { v: 'o1', by: 'pat', at: '2026-12-23 09:00:00' };
    await quietReload(function () { return F.valueOf('status', K[5]) === 'o1'; });
    var it = menuItem('Waiting on PI'), had = !!it, n0 = posts();
    if (it) clickEl(it); await sleep(350);
    rec('NT-list-reload', had && posts() === n0 + 1 && lastPost().prev === 'o3' && serverVal(K[5]) === 'o1' && /Not saved: since/.test(toastText()) && !!toastBtn('Set Waiting on PI anyway'), JSON.stringify([had, lastPost()]) + toastText().slice(-200));
    await noToasts();
    var NOTE = /filter still shows/;
    await search('Progress = "Not started"');
    window.__FIELD_FAIL = true; F.setField(K[5], 'status', 'o3'); await sleep(1900); window.__FIELD_FAIL = false;
    var f0 = NOTE.test(toastText()); await noToasts();
    F.setField(K[5], 'status', 'o3'); await until(function () { return NOTE.test(toastText()); }, 6000);
    var f1 = NOTE.test(toastText()); await noToasts();
    rec('NT-note-fail', !f0 && f1, JSON.stringify([f0, f1]));
    await search('Next step contains "call"'); await sleep(200);
    F.setField(K[5], 'status', 'o1'); await sleep(1900);
    var f2 = NOTE.test(toastText()); await noToasts();
    await search('Todo contains "call"'); await sleep(200);   // the old name counts
    F.setField(K[5], 'nextstep', 'Not that'); await until(function () { return NOTE.test(toastText()); }, 6000);
    var f3 = NOTE.test(toastText()); await noToasts();
    await search('call'); await sleep(200);   // a plain word reads the texts
    F.setField(K[3], 'nextstep', 'Nor this'); await until(function () { return NOTE.test(toastText()); }, 6000);
    var f4 = NOTE.test(toastText()); await noToasts();
    rec('NT-note-names', !f2 && f3 && f4, JSON.stringify([f2, f3, f4]));
    await search('Progress = "Not started"'); await sleep(200);
    var rk = K[5], vals = {}; vals[rk] = 'o3';
    F.setFieldsBulk ? F.setFieldsBulk('status', vals, 'set to Done') : null;
    await until(function () { return NOTE.test(toastText()); }, 6000);
    rec('NT-note-bulk', NOTE.test(toastText()), toastText().slice(-260));
    await noToasts(); await search('');
  };
  // ---- lookup columns (box-1, lookup-2 to -12, x-1 to x-3, a11y-10) ------------------------------------------------------
  function lm(m) { window.__LOOKUP_MODE = m || ''; }
  async function waitNoBox(ms) { await until(function () { return !xBox(); }, ms || 3000); }
  S.lookup_late = async function () {
    // Enter before the matches, then a click on the next cell: saved when they come
    lm('slow');
    var n0 = posts();
    await lOpen(K[1]); xTypeIf('Doe, Pat'); await until(function () { return lAsks().length > 0; }, 2000); xKeyIf('Enter'); await sleep(60);
    var says = xSays(), next = lCell(K[3]);
    next.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); clickEl(next); await sleep(200);
    var second = xIn() ? xIn().value : null, early = posts() - n0;
    await until(function () { return posts() > n0; }, 3000); await sleep(150);
    var p = lastPost() || {};
    rec('NL-late', says === 'Saves when the matches arrive\u2026' && second === JANE && early === 0 && p.row_key === K[1] && p.value === '002222' + US + 'Doe, Pat' && !!xBox() && xIn().value === JANE, JSON.stringify([says, second, early, p]));
    lm(''); await lCloseBox();
    // two people of that name: not saved silently, given back by its message
    lm('slow'); var n1 = posts(), a1 = lAsks().length;
    await lOpen(E4); xTypeIf(JOHN); await until(function () { return lAsks().length > a1; }, 2000); xKeyIf('Enter'); await sleep(60);
    clickEl(document.body); document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); await waitNoBox(1000);
    await sleep(1000); lm('');
    var c = cardWith('more than one match reads'), b = toastBtn('Edit it again');
    var sent1 = posts() - n1; if (b) clickEl(b); await until(function () { return !!xBox(); }, 2000); await sleep(100);
    rec('NL-late-twins', sent1 === 0 && !!c && !!xIn() && xIn().value === JOHN, JSON.stringify([sent1, c && c.textContent, xIn() && xIn().value]));
    await lCloseBox(); await noToasts();
    // not strict, Enter first, two of the name: the list opens, nothing saved; Enter again keeps the name as the line says
    lm('slow'); var n2 = posts(), a2 = lAsks().length;
    await lOpen(E5); xTypeIf(JOHN); await until(function () { return lAsks().length > a2; }, 2000); xKeyIf('Enter');
    await sleep(1000); lm('');
    var t = { open: !!xBox(), sent: posts() - n2, list: xList(), says: xSays() };
    rec('NL-twins', t.open && t.sent === 0 && !!t.list && t.list.length === 2 && t.says === 'More than one match reads that: pick one from the list, or Save keeps the name with no ID.', JSON.stringify(t));
    await lCloseBox();
  };
  S.lookup_fail = async function () {
    var JH = window.Penumbra.journalHost, n = 0, o = JH.sessionExpired; JH.sessionExpired = function () { n++; };
    var RE = /get_autofill_values\.php/, mode = 0;
    var back = fake(RE, function () { return mode === 1 ? { status: 502, text: '<html><body>Bad gateway</body></html>', ts: 'parsererror' } : mode === 2 ? { status: 500, json: { error: 'A database error occurred.' } } : null; });
    mode = 1; await lOpen(K[1]); await lSearch('smith');
    var s1 = { says: xSays(), open: !!xBox(), dlg: n, v: xIn() && xIn().value };
    rec('NL-502', s1.open && s1.dlg === 0 && /^Could not load matches/.test(s1.says) && s1.v === 'smith', JSON.stringify(s1));
    // back to two letters: the hint, not the old error
    xTypeIf('sm'); await sleep(400);
    rec('NL-short', /3/.test(xSays()) && !/Could not load/.test(xSays()) && !lBad(), xSays());
    // Enter after a failed search asks again, and the ID is kept
    mode = 2; await lOpen(K[1]); xTypeIf('Doe, Pat'); await sleep(20); var a0 = lAsks().length, n0 = posts();
    xKeyIf('Enter'); await sleep(300);
    var f1 = { open: !!xBox(), sent: posts() - n0, says: xSays() };
    mode = 0; xKeyIf('Enter'); await until(function () { return posts() > n0; }, 3000); await sleep(200);
    rec('NL-retry', f1.open && f1.sent === 0 && f1.says === 'A database error occurred.' && lastPost().value === '002222' + US + 'Doe, Pat' && !xBox(), JSON.stringify([f1, lastPost()]));
    // failed twice: the line says what Save does, and Save does it
    mode = 2; await lOpen(E2); xTypeIf('Jones, Ann'); await sleep(20); var n1 = posts();
    xKeyIf('Enter'); await sleep(300); xKeyIf('Enter'); await sleep(300);
    var f2 = { open: !!xBox(), sent: posts() - n1, says: xSays() };
    xKeyIf('Enter'); await until(function () { return posts() > n1; }, 2000); await sleep(150);
    rec('NL-giveup', f2.open && f2.sent === 0 && /Save keeps it as typed, with no ID\.$/.test(f2.says) && lastPost().value === 'Jones, Ann', JSON.stringify([f2, lastPost()]));
    // a save refused by a proxy's HTML page is not a lost sign-in
    back(); await noToasts(); mode = 0;
    back = fake(SF, function () { return { status: 502, text: '<html><body>Bad gateway</body></html>', ts: 'parsererror' }; });
    window.Penumbra.fields.setField(K[7], 'reviewer', null); await sleep(200); back();
    rec('NL-502-save', /could not be saved/.test(toastText()) && !/sign-in/.test(toastText()), toastText());
    // offline is not a lost sign-in either
    var I = window.Penumbra.fields._internals, on = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
    var off = [I.lkAuthFailed({ status: 0 }), I.signInLost({ status: 0, getResponseHeader: function () { return null; } }, 'error')];
    delete navigator.onLine;
    rec('NL-offline', JSON.stringify(off) === '[false,false]' && I.lkAuthFailed({ status: 0 }) === true, JSON.stringify(off));
    JH.sessionExpired = o; await noToasts();
  };
  S.lookup_list = async function () {
    var F = window.Penumbra.fields, def = F.defByName('Reviewer');
    lm('many'); await lOpen(K[1]); await lSearch('smith');
    var m = document.querySelector('#pnbTextBox .pnb-lookup-more'), r = m ? m.getBoundingClientRect() : null, w = xIn().value;
    rec('NL-more', !!m && m.textContent === 'First 50 of 60: keep typing to narrow them' && r.height > 14 && (xList() || []).length === 50, m ? m.outerHTML + ' ' + r.height : 'none');
    // the arrows never land on it: Up from the text is the last match
    xKey('ArrowUp'); await sleep(80);
    rec('NL-more-skip', xIn().value === 'Smith 50', xIn().value);
    await lCloseBox();
    // the focus away while it searches: the matches are there on the way back
    if (def) def.strict = true;
    lm('slow'); var a0 = lAsks().length;
    await lOpen(K[1]); xTypeIf('smith'); await until(function () { return lAsks().length > a0; }, 2000);
    xIn().dispatchEvent(new FocusEvent('blur')); $(xIn()).trigger('blur'); xIn().blur(); await sleep(1000);
    xIn().focus(); await sleep(1000); lm('');
    var l1 = xList();
    rec('NL-back', !!l1 && l1.length === 4 && lAsks().length === a0 + 1, JSON.stringify([l1, lAsks().length - a0, xSays()]));
    // strict: Enter with the list closed lists the matches again
    xKey('Escape'); await sleep(80); var shut = xList(); xKeyIf('Enter'); await sleep(500);
    rec('NL-strict-enter', !shut && !!xBox() && (xList() || []).length === 4, JSON.stringify([shut, xList(), xSays()]));
    if (def) def.strict = false;
    await lCloseBox();
    // two of one name, by the arrows: the line is about them, not "Searching"
    await lOpen(K[1]); await lSearch('smi'); await lDown(2);
    rec('NL-arrow-twin', xIn().value === JOHN && /^More than one match reads that/.test(xSays()), xIn().value + ' | ' + xSays());
    await lCloseBox();
    // the journal ticked on, the saved report's off
    window._penumbraJournalWasOnAtLoad = false; var a1 = lAsks().length;
    await lOpen(K[1]); xTypeIf('smith'); await sleep(500);
    var off = { says: xSays(), asks: lAsks().length - a1 };
    window._penumbraJournalWasOnAtLoad = true; await lCloseBox();
    rec('NL-joff', /^Save the report first: its journal is off/.test(off.says) && off.asks === 0, JSON.stringify(off));
    // the server's own row limit
    var rows = []; for (var i = 0; i < 500; i++) rows.push({ label: 'Smith ' + i, value: 'V' + i });
    var back = fake(/get_autofill_values\.php/, function () { return { status: 200, json: rows }; });
    await lOpen(K[1]); await lSearch('smith');
    var c1 = xSays(); back(); await lCloseBox();
    rec('NL-cut', c1.indexOf('the first 50 of 500 or more are listed') >= 0, c1);
    // two people of one name in a card's text: their IDs
    await noToasts();
    window.Penumbra.fields.setField(K[7], 'reviewer', '004321' + US + JOHN); await sleep(300);
    var t = toastText();
    rec('NL-ids', /004321/.test(t) && /009999/.test(t), t);
    await noToasts();
  };
  // ---- the setup (defs-2, -7, -8, -9, -10, lookup-5, -10, a11y-12 and x-1, table-10, server-3 and x-1, outputs-5) ---------
  function L0() { return document.getElementById('journalFieldList'); }
  function defRow(k) { return L0().querySelector('.journal-field-def[data-key="' + k + '"]'); }
  function status() { return document.getElementById('journalFieldStatus').textContent; }
  async function openSetup(sql) {
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(sql || 'SELECT * FROM JR_FIXTURE'); else $('#sqlQuery').val(sql || 'SELECT * FROM JR_FIXTURE');
    var cfg = document.getElementById('journalRowConfig');
    for (var e = cfg; e && e !== document.body; e = e.parentElement) { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; }
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    window.Penumbra.fields.render(); await sleep(250);
  }
  async function nameIt(key, v) { var i = defRow(key).querySelector('.journal-field-def-label'); i.value = v; $(i).trigger('change'); await sleep(40); var now = defRow(key).querySelector('.journal-field-def-label').value; return [now, status()]; }
  S.textsetup_names = async function () {
    await openSetup();
    var out = {}, all = { comma: 'Comment, if any', lt: 'Days <30', gt: 'ROI>5%', eq: 'A=B', brace: 'Set {A}', quote: 'He said "no"', slashes: '// urgent', by: 'Reviewed by', on: 'Reviewed on', mine: 'Notes' };
    for (var k in all) out[k] = await nameIt('nextstep', all[k]);
    var refused = Object.keys(all).filter(function (k) { return out[k][0] === 'Next step' && / It is still Next step\.$/.test(out[k][1]); });
    rec('NS-names', refused.length === 10, JSON.stringify(out));
    var ok = await nameIt('nextstep', 'Next   step  2');
    rec('NS-spaces', ok[0] === 'Next step 2' && window._penumbraJournalFields.filter(function (f) { return f.key === 'nextstep'; })[0].label === 'Next step 2', JSON.stringify(ok));
    // its own who and when names against the columns there are; a nested table's column
    var ndc = window.Penumbra.journalHost.dataColumns, nst = window.Penumbra.journalHost.nestedColumns;
    window.Penumbra.journalHost.dataColumns = function () { return ndc().concat(['AUDITED SET ON']); };
    window.Penumbra.journalHost.nestedColumns = function () { return ['TASK_STATUS', 'TASKS.TASK_STATUS']; };
    var a = await nameIt('nextstep', 'Audited'), b = await nameIt('nextstep', 'Task_Status');
    window.Penumbra.journalHost.dataColumns = ndc; window.Penumbra.journalHost.nestedColumns = nst;
    rec('NS-own-who', a[0] === 'Next step 2' && /AUDITED SET ON|Audited set on/.test(a[1]) && b[0] === 'Next step 2' && /taken/.test(b[1]), JSON.stringify([a, b]));
    rec('NS-nested-host', Array.isArray(nst()), JSON.stringify(nst()));
  };
  S.textsetup_keys = async function () {
    await openSetup();
    // removed and added again: a new, empty column (its values are still in the page)
    var before = window._penumbraJournalFields.length, JK = window.Penumbra.journalHost, uk = JK.usedKeys;
    JK.usedKeys = function () { return (uk.call(JK) || []).filter(function (k) { return String(k) !== 'nextstep'; }); };   // the server's list is from before its first value
    clickEl(defRow('nextstep').querySelector('.journal-field-def-remove')); await sleep(120);
    var u = document.querySelector('#journalFieldStatus .journal-field-undo'), f1 = act();
    var okU = !!u && f1 === u;
    clickEl(document.getElementById('journalAddTextBtn')); await until(function () { return window._penumbraJournalFields.length === before; }, 2000); await sleep(200);
    var nf = window._penumbraJournalFields.filter(function (f) { return f.type === 'text'; })[0];
    JK.usedKeys = uk;
    rec('NS-newkey', !!nf && nf.key !== 'nextstep' && document.querySelectorAll('#resultsTable .journal-field-cell[data-toggle-key="' + (nf && nf.key) + '"] .pnb-text-val').length === 0, JSON.stringify(nf));
    // Remove, Undo: the focus on the line's Undo or an + Add, then on the column's name
    clickEl(defRow(nf.key).querySelector('.journal-field-def-remove')); await sleep(120);
    var f2 = act(), un = document.querySelector('#journalFieldStatus .journal-field-undo');
    if (un) clickEl(un); await sleep(150);
    rec('NS-focus-undo', okU && f2 === un && act() === defRow(nf.key).querySelector('.journal-field-def-label'), JSON.stringify([okU, f2 && f2.outerHTML.slice(0, 120), act() && act().outerHTML.slice(0, 160)]));
    // Restore of a retired option (2026-12-24, jopts: the options open under the line)
    clickEl(defRow('status').querySelector('.journal-field-def-more')); await sleep(60);
    var rs = defRow('status').querySelector('li[data-id="o4"] .journal-field-opt-restore');
    clickEl(rs); await sleep(120);
    rec('NS-focus-restore', act() === defRow('status').querySelector('li[data-id="o4"] .journal-field-opt-label'), act() && act().outerHTML.slice(0, 160));
  };
  // a check of the tables that failed: said as that, and asked again (NT_BEFORE: its values are never read)
  S.textsetup_check = async function () {
    var asks = 0, back = fake(/action=field_status/, function (o, n) { asks++; return n === 1 ? { status: 500, json: { status: 'error' } } : null; });
    await openSetup();
    var r0 = window.Penumbra.fields.ready(), n0 = window._penumbraJournalFields.length;
    clickEl(document.getElementById('journalAddDateBtn')); await sleep(300);
    var s1 = status(), n1 = window._penumbraJournalFields.length;
    clickEl(document.getElementById('journalAddDateBtn')); await sleep(300); back();
    rec('NS-check', r0 === null && /could not be checked/.test(s1) && /date column/i.test(s1) && !/ALTER|one column/.test(s1) && n1 === n0 && window._penumbraJournalFields.length === n0 + 1 && asks === 2, JSON.stringify([r0, s1, asks, n0, n1, status()]));
  };
  S.textsetup_toggles = async function () {
    // a toggle's name warnings: the who and when columns, an old name, the filter's signs, a nested table's column
    var JH = window.Penumbra.journalHost, W = function () { return document.getElementById('journalToggleWarn') ? document.getElementById('journalToggleWarn').textContent : null; };
    await openSetup();
    var tg = window._penumbraJournalToggles || [], t0 = tg[0], l0 = t0 && t0.label, res = {};
    var say = function (l) { t0.label = l; JH.nameWarn(); return W() || ''; };
    res.old = say('Todo'); res.comma = say('Done, checked'); res.field = say('Next step'); res.plain = say(l0);
    rec('NS-toggle-warn', /was the name of .Next step/.test(res.old) && /comma/.test(res.comma) && /also the name of a text column/.test(res.field) && !/rename this toggle/.test(res.plain), JSON.stringify(res));
    // (2026-12-24) {Draft}, Draft}: no way of writing it names such a toggle, so only a new name is offered
    var br = ['{Draft}', 'Draft}', 'Open{Draft}'].map(say), mid = say('Draft {two} x'); say(l0);
    rec('NS-toggle-brace', br.every(function (b) { return /begins with \{ or ends with \}/.test(b) && /rename this toggle/.test(b) && !/single quotes/.test(b); }) && !/begins with \{/.test(mid), JSON.stringify(br.concat(mid)));
  };
  S.textsetup_big = async function () {
    // over 5,000 rows: the heading's Set is off, and says why; a text refused as another set is saving is offered back
    var F = window.Penumbra.fields, JH = window.Penumbra.journalHost, sk = JH.shownKeys, th = xHead();
    JH.shownKeys = function () { var o = []; for (var i = 0; i < 5001; i++) o.push('k' + i); return o; };
    var hi = F.headerItem(th); JH.shownKeys = sk;
    rec('NS-big', !!hi && hi.disabled && /5,000/.test(hi.why || ''), JSON.stringify(hi));
    var back = fake(SFB, function (o, n) { return n === 1 ? { wait: 900 } : null; }), v = {}; v[K[1]] = 'o1';
    F.setFieldsBulk('status', v, 'set'); await sleep(30);
    await xBulkBox(); xTypeIf('Kept text'); await sleep(20); xKeyIf('Enter'); await sleep(200);
    var b = toastBtn('Edit it again'), t = toastText(); await sleep(900); back();
    if (b) clickEl(b); await until(function () { return !!xBox(); }, 2000); await sleep(80);
    rec('NS-busy', !!b && /still being saved/.test(t) && !!xIn() && xIn().value === 'Kept text' && /for 36 rows/.test(document.getElementById('pnbTextBoxLbl').textContent), JSON.stringify([t, xIn() && xIn().value]));
    await lCloseBox();
  };
  S.lookupsetup_src = async function () {
    var SQ = function (src) { return "SELECT * FROM JR_FIXTURE WHERE PI = '[PROMPT;name=pi;label=PI Name;autofill=" + src + "]' AND S = '[PROMPT;name=sp;label=Sponsor;autofill=SPONSORS.NAME]'"; };
    await openSetup(SQ("FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID|ACTIVE = 'Y'"));
    var tx = (defRow('reviewer').querySelector('.journal-lookup-notes') || { textContent: '' }).textContent.replace(/\s+/g, ' ');   // (2026-12-24, jopts) its note: the line over it names the prompt as well
    rec('NS-prompt-changed', /PI Name/.test(tx) && /chang/.test(tx) && !/written by someone with an SQL grant/.test(tx), tx.slice(0, 700));
    await openSetup("SELECT * FROM JR_FIXTURE WHERE S = '[PROMPT;name=sp;label=Sponsor;autofill=SPONSORS.NAME]'");
    var tx2 = (defRow('reviewer').querySelector('.journal-lookup-notes') || { textContent: '' }).textContent.replace(/\s+/g, ' ');
    rec('NS-prompt-gone', /PI Name/.test(tx2) && !/written by someone with an SQL grant/.test(tx2), tx2.slice(0, 700));
    // two lookups: each strict box says whose it is
    clickEl(document.getElementById('journalAddLookupBtn')); await sleep(400);
    var bx = L0().querySelectorAll('.journal-lookup-strict-in'), ids = Array.prototype.map.call(bx, function (b) { return b.id; }), al = Array.prototype.map.call(bx, function (b) { return b.getAttribute('aria-label'); });
    rec('NS-strict-names', bx.length === 2 && ids[0] && ids[0] !== ids[1] && al[0] === 'Only values from the list: Reviewer' && al[1] !== al[0] && /^Only values from the list: /.test(al[1] || ''), JSON.stringify([ids, al]));
    // a custom source typed, then a press on Try it: the press lands, the source stays
    window.penumbra_vars.isAdmin = true;
    var k2 = window._penumbraJournalFields[window._penumbraJournalFields.length - 1].key, s = defRow(k2).querySelector('.journal-lookup-from');
    s.value = Array.prototype.filter.call(s.options, function (o) { return /^Custom/.test(o.textContent); })[0].value; $(s).trigger('change'); await sleep(150);
    var src = defRow(k2).querySelector('.journal-lookup-src'); src.focus(); src.value = 'PEOPLE.NAME:UNITY_ID';
    var tr = defRow(k2).querySelector('.journal-lookup-try-in');
    tr.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
    src.dispatchEvent(new Event('change', { bubbles: true })); tr.focus(); tr.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, view: window })); clickEl(tr); await sleep(250);
    var tr2 = defRow(k2).querySelector('.journal-lookup-try-in'), d2 = window._penumbraJournalFields.filter(function (f) { return f.key === k2; })[0];
    rec('NS-custom-focus', act() === tr2 && d2.source === 'PEOPLE.NAME:UNITY_ID', JSON.stringify([act() && act().className, d2]));
  };
  // ---- cards, the details window, groups (layouts-1, -7, -9, -10, -12, x-1, box-8, a11y-9, a11y x-1, server x-1) ----------
  function setServer(fk, rk, v, by) { var m = window.__J.fields[fk] = window.__J.fields[fk] || {}; if (v === null) delete m[rk]; else m[rk] = { v: v, by: by || 'kim', at: '2026-12-23 09:00:00' }; }
  async function cardsOn(cfg) {
    var C = window.Penumbra.cards; C.setReport(cfg); C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000); await sleep(300);
  }
  function cellIn(host, fk, rk) { return host ? host.querySelector('.journal-field-cell[data-toggle-key="' + fk + '"][data-row-key="' + CSS.escape(rk) + '"]') : null; }
  function hostEl() { return document.getElementById('pnbCardsHost'); }
  function detEl() { return document.getElementById('pnbCardDetails'); }
  function cardAt(fk, rk) { var b = cellIn(hostEl(), fk, rk); return b ? b.closest('.pnb-card') : null; }
  async function openDetails(card) {
    var t = card.querySelector('.pnb-card-title') || card;
    clickEl(t); await until(function () { return !!detEl() && detEl().getClientRects().length > 0; }, 3000); await sleep(150);
    return detEl();
  }
  S.text_cards = async function () {
    await cardsOn({ title: 'PROTOCOL NO.', pill: XSENT.toUpperCase(), fields: [XSENT.toUpperCase(), SENT.toUpperCase(), 'PROTOCOL TYPE'] });
    var c3 = cardAt('nextstep', K[3]), pill = c3 ? c3.querySelector('.pnb-card-pill .journal-field-cell') : null;
    if (!pill) { rec('NC-start', false, 'no card'); return; }
    // someone else's change, brought by a quiet reload: the pill, the fields, the details window; the focus stays on the pill
    c3.scrollIntoView({ block: 'center' }); await sleep(80);   // its own copy is on screen, behind the window
    var det = await openDetails(c3), d0 = cellIn(det, 'nextstep', K[3]);
    var before = [xText(pill), d0 && xText(d0)];
    setServer('nextstep', K[3], 'Theirs, on a card'); setServer('status', K[3], 'o3');
    await quietReload(function () { return window.Penumbra.fields.valueOf('nextstep', K[3]) === 'Theirs, on a card'; }); await sleep(300);
    c3 = cardAt('nextstep', K[3]);
    var now = { pill: xText(c3.querySelector('.pnb-card-pill .journal-field-cell')), field: xText(cellIn(c3.querySelector('.pnb-card-fields'), 'nextstep', K[3])), status: cellIn(c3, 'status', K[3]).textContent.trim(),
                det: xText(cellIn(detEl(), 'nextstep', K[3])), detStatus: cellIn(detEl(), 'status', K[3]).textContent.trim() };
    rec('NC-reload', JSON.stringify(before) === JSON.stringify(['Call the PI', 'Call the PI']) && JSON.stringify(now) === JSON.stringify({ pill: 'Theirs, on a card', field: 'Theirs, on a card', status: 'Done', det: 'Theirs, on a card', detStatus: 'Done' }), JSON.stringify([before, now]));
    // Edit from the details window's own menu: the box at that copy, the focus back on it
    var dv = cellIn(detEl(), 'nextstep', K[3]); rclick(dv);
    await until(function () { return !!actItem('field-nextstep'); }, 3000);
    var it = actItem('field-nextstep'); if (it) { clickEl(it); await until(function () { return !!subItem('Edit' + ELL); }, 3000); clickEl(subItem('Edit' + ELL)); }
    await until(function () { return !!xBox(); }, 3000); await sleep(120);
    dv = cellIn(detEl(), 'nextstep', K[3]);
    var at = xBox() && boxAt(xBox().getBoundingClientRect(), dv.getBoundingClientRect()), exp = dv.getAttribute('aria-expanded');
    if (xIn()) xKeyIf('Escape'); await sleep(150);
    rec('NC-details', !!it && at && exp === 'true' && !!detEl() && detEl().contains(act()) && act() === cellIn(detEl(), 'nextstep', K[3]), JSON.stringify([!!it, at, exp, act() && act().className, !!detEl() && detEl().contains(act())]));
    // ...its date column's Pick a date too, and the list of a pick list closes back to it
    kd(act(), 'Escape'); await sleep(250);
    if (detEl()) { var x = detEl().querySelector('.pnb-cd-close, [aria-label="Close"]'); if (x) clickEl(x); await sleep(250); }
    // Up and Down between the cards' buttons of one column
    var all = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card-pill .journal-field-cell'), function (b) { return b.getClientRects().length; });
    all[0].scrollIntoView({ block: 'center' }); all[0].focus(); var e1 = kd(all[0], 'ArrowDown'); await sleep(60); var a1 = act();
    var same = document.querySelectorAll('#pnbCardsHost .pnb-card .journal-field-cell[data-toggle-key="nextstep"]'), i1 = Array.prototype.indexOf.call(same, a1);
    kd(a1, 'ArrowUp'); await sleep(60);
    rec('NC-updown', all.length > 2 && e1.defaultPrevented && i1 > 0 && a1 !== all[0] && act() === all[0], JSON.stringify([all.length, i1, a1 && a1.getAttribute('data-row-key'), act() === all[0]]));
    // a card without the column: Edit... from its menu, Escape: the focus is on the card
    await cardsOn({ title: 'PROTOCOL NO.', pill: SENT.toUpperCase(), fields: ['PROTOCOL TYPE'] });
    var cs = cardAt('status', K[3]); cs.scrollIntoView({ block: 'center' }); await sleep(100); cs.focus(); var csF = act() === cs;   // the menu by keyboard (Shift+F10): no point, no button
    cs.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, button: 0, clientX: 0, clientY: 0 }));

    await until(function () { return !!actItem('field-nextstep'); }, 3000);
    it = actItem('field-nextstep'); if (it) { clickEl(it); await until(function () { return !!subItem('Edit' + ELL); }, 3000); clickEl(subItem('Edit' + ELL)); }
    await until(function () { return !!xBox(); }, 3000); await sleep(100); var had = !!xBox();
    if (xIn()) xKeyIf('Escape'); await sleep(200);
    rec('NC-nocopy', had && !!act() && act() !== document.body && (act() === cardAt('status', K[3]) || !!act().closest('.pnb-card')), JSON.stringify([had, csF, act() ? act().tagName + '.' + act().className : 'none']));
  };
  S.text_place = async function () {
    // someone else's change under the focus: the focus stays on the row's cell
    var c = xCell(K[3]); c.focus();
    setServer('nextstep', K[3], 'Changed under the focus');
    await quietReload(function () { return window.Penumbra.fields.valueOf('nextstep', K[3]) === 'Changed under the focus'; }); await sleep(200);
    rec('NC-focus', isCell(act(), 'nextstep', K[3]) && xText(act()) === 'Changed under the focus', act() ? act().outerHTML.slice(0, 200) : 'none');
    // an empty cell's name starts with the words it shows
    var names = [xCell(K[1]).getAttribute('aria-label'), xCell(K[3]).getAttribute('aria-label')], st = document.querySelector('#resultsTable .journal-field-cell.is-empty[data-toggle-key="status"]');
    rec('NC-name', /^Add text: Next step, row /.test(names[0]) && /^Next step, row .*: Changed under the focus, set by kim/.test(names[1]) && !!st && /^Choose: Progress, row /.test(st.getAttribute('aria-label')), JSON.stringify([names, st && st.getAttribute('aria-label')]));
    // a Hebrew text too long for its cell shows its beginning
    var heb = '\u05D0\u05D1\u05D2 ' + new Array(12).join('\u05D3\u05D4\u05D5\u05D6\u05D7 ') + '\u05EA'; setServer('nextstep', K[5], heb);
    await quietReload(function () { return window.Penumbra.fields.valueOf('nextstep', K[5]) === heb; }); await sleep(200);
    var b = xCell(K[5]), sp = b.querySelector('.pnb-text-val'), td = b.closest('td'); sp.style.maxWidth = '120px'; sp.style.display = 'inline-block'; b.style.maxWidth = '130px';
    var r = document.createRange(); r.setStart(sp.firstChild, 0); r.setEnd(sp.firstChild, 1); var a = r.getBoundingClientRect(), o = sp.getBoundingClientRect();
    rec('NC-rtl', sp.getAttribute('dir') === 'auto' && a.left >= o.left - 1 && a.right <= o.right + 1 && sp.scrollWidth > sp.clientWidth, JSON.stringify([sp.getAttribute('dir'), a.left, a.right, o.left, o.right, sp.scrollWidth, sp.clientWidth]));
  };
  S.text_regroup = async function () {
    await until(function () { return bandNames().length > 1; }, 5000); await sleep(400);
    var names0 = bandNames(), hd = bandOf('Call the PI').querySelector('.group-header');
    clickEl(hd); await sleep(400);
    // the page glides to an opened band (Firefox: 750 ms), and a scroll closes a menu: wait until it stands still
    var still = 0, sy = window.scrollY; for (var w = 0; w < 80 && still < 6; w++) { await sleep(50); still = window.scrollY === sy ? still + 1 : 0; sy = window.scrollY; }
    var cell = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .journal-field-cell[data-toggle-key="status"]'), function (b) { return b.getClientRects().length && b.getAttribute('data-row-key') === K[5]; })[0]
      || Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .journal-field-cell[data-toggle-key="status"]'), function (b) { return b.getClientRects().length; })[0];
    if (!cell) { rec('NC-regroup', false, 'no cell on screen; bands ' + names0.join(' | ')); return; }
    clickEl(cell); await until(function () { return !!menuEl(); }, 2000);
    var up0 = !!menuEl();
    setServer('nextstep', K[3], 'A band of its own'); 
    await quietReload(function () { return window.Penumbra.fields.valueOf('nextstep', K[3]) === 'A band of its own'; }); await sleep(900);
    var up1 = !!menuEl(), in1 = document.contains(cell), names1 = bandNames();
    kd(document.activeElement || document.body, 'Escape'); await sleep(100); if (menuEl()) { document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, view: window })); clickEl(document.body); }
    await until(function () { return bandNames().indexOf('A band of its own') >= 0; }, 5000);
    var names2 = bandNames();
    rec('NC-regroup', up0 && up1 && in1 && names1.indexOf('A band of its own') < 0 && names2.indexOf('A band of its own') >= 0, JSON.stringify([up0, up1, in1, names0, names1, names2]));
    // a text box open in a group's row: the same
    await sleep(300);
    var t = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .journal-field-cell[data-toggle-key="nextstep"]'), function (b) { return b.getClientRects().length; })[0];
    clickEl(t); await until(function () { return !!xBox(); }, 2000); xTypeIf('half a line');
    setServer('nextstep', K[7], 'Another band'); 
    await quietReload(function () { return window.Penumbra.fields.valueOf('nextstep', K[7]) === 'Another band'; }); await sleep(900);
    var b1 = { box: !!xBox(), v: xIn() && xIn().value, names: bandNames().indexOf('Another band') };
    if (xIn()) xKeyIf('Escape'); await sleep(100); if (xIn()) xKeyIf('Escape');
    await until(function () { return bandNames().indexOf('Another band') >= 0; }, 5000);
    rec('NC-regroup-box', b1.box && b1.v === 'half a line' && b1.names < 0 && bandNames().indexOf('Another band') >= 0, JSON.stringify([b1, bandNames()]));
  };
  S.textsetup_move = async function () {
    await openSetup();
    clickEl(defRow('status').querySelector('.journal-field-def-more')); await sleep(60);   // (2026-12-24, jopts) the options open under the line
    // a retired option's rows: the focus after the move; 5,000 at a time
    var said = [], cf = window.confirm; window.confirm = function (m) { said.push(m); return true; };
    var mv = function () { return defRow('status').querySelector('li[data-id="o4"] .journal-field-opt-move'); };
    var sentN = null, back = fake(SFB, function (o) { sentN = Object.keys(typeof o.data === 'string' ? JSON.parse(o.data).values || {} : (o.data && (typeof o.data.values === 'string' ? JSON.parse(o.data.values) : o.data.values)) || {}).length; return { status: 200, json: { status: 'success', results: {}, saved: sentN, skipped: [], conflicts: {} } }; });
    var st = window._penumbraFieldState.status = window._penumbraFieldState.status || {}, extra = [];
    for (var i = 0; i < 5200; i++) { var k = 'zz' + i + '\u241Fq'; extra.push(k); st[k] = { v: 'o4', by: 'kim', at: '2026-12-01 09:00:00' }; }
    window.Penumbra.fields.render(); await sleep(200);
    var b = mv(), lab = b ? b.textContent : null; if (b) clickEl(b); await until(function () { return !!actItem('move-o2') || !!actItem('move-clear'); }, 2000);
    var a = actItem('move-o2') || actItem('move-clear'); if (a) clickEl(a); await sleep(400);
    rec('NC-move-5000', /5,?20/.test(lab || '') && said.length === 1 && /^Set 5,000 rows from /.test(said[0]) && /the other 20\d stay until you do it again/.test(said[0]) && sentN === 5000, JSON.stringify([lab, said, sentN]));
    back(); extra.forEach(function (k) { delete st[k]; }); said = [];
    window.Penumbra.fields.render(); await sleep(150);
    b = mv(); if (b) { b.focus(); clickEl(b); } await until(function () { return !!actItem('move-o2'); }, 2000);
    a = actItem('move-o2'); if (a) clickEl(a); await sleep(600);
    var li = defRow('status').querySelector('li[data-id="o4"]');
    rec('NC-move-focus', !mv() && !!act() && act() !== document.body && document.getElementById('journalFieldList').contains(act()), JSON.stringify([!!mv(), act() && act().outerHTML.slice(0, 160), said, li && li.textContent]));
    window.confirm = cf;
  };

  // ---- what had no test yet: a snippet button's grouping and sort by a journal column (table x-3), distinct() of one (outputs
  // x-2), the save dialog's words (defs-7), the key change's kinds and the locks, the toggles' warning about a nested table's
  // column, the empty cells' words in every theme (a11y-7) ----------------------------------------------------------------
  //FIXTURE-BEGIN
      if (S === 'text_snipagg') { st.viewOptions.journalFields.filter(function (f) { return f.key === 'nextstep'; })[0].label = 'PI'; st.reportSnippet = '<p id="nxagg">[distinct(PI)] [distinct(PROGRESS)] [distinct(PROTOCOL TYPE)]</p>'; }
      if (S === 'textsetup_nest') rows.forEach(function (r) { r['AWARDS'] = '@@JSON[{"REVIEWED":"x","SPONSOR_REF":"y"}]'; });
  //FIXTURE-END
  function textOfCard(c) { return c.textContent.replace(/\s+/g, ' ').trim(); }
  function snipAct(name, value) {
    var a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'trigger'); a.setAttribute('data-action-value', name + '|' + value);
    document.getElementById('reportSnippetOutput').appendChild(a); clickEl(a);
  }
  S.text_snipbtn = async function () {
    var want = JSON.stringify([CALL, RESUME, MARK, '[Blank]']), by = function () { var g = JR.buildStateObject(); return String(g.groupBy == null ? '' : g.groupBy); };
    var out = {};
    snipAct('group_by', 'Next step'); await until(function () { return bandNames().length >= 4; }, 5000); await sleep(150);
    out.name = [bandNames(), by()];
    snipAct('group_by', 'PROTOCOL TYPE'); await until(function () { return bandNames().indexOf(CALL) < 0; }, 5000); await sleep(150);
    var plain = bandNames();
    snipAct('group_by', 'todo'); await until(function () { return bandNames().indexOf(CALL) >= 0; }, 5000); await sleep(150);
    out.old = [bandNames(), by()];
    snipAct('group_by', 'PROTOCOL TYPE,Next step'); await until(function () { return by().indexOf(',') > 0; }, 5000); await sleep(150);
    out.deep = by();
    snipAct('group_by', '__JOURNAL_FIELD__nextstep'); await until(function () { return by().indexOf(',') < 0; }, 5000); await sleep(150);
    out.inner = by();
    rec('NB-group', JSON.stringify(out.name[0]) === want && out.name[1] === 'Next step' && plain.length > 0 && plain.indexOf(CALL) < 0
      && JSON.stringify(out.old[0]) === want && out.old[1] === 'Next step' && out.inner === 'Next step', JSON.stringify([out, plain]));
    rec('NB-deep', out.deep === 'PROTOCOL TYPE,Next step', out.deep);
    await noToasts();
    snipAct('group_by', 'Notes'); await sleep(400);
    rec('NB-notes', by() === 'Next step' && /not found/.test(cards().map(textOfCard).join(' ')), by() + ' | ' + cards().map(textOfCard).join(' '));
    await noToasts();
    JR.removeGrouping(); await sleep(400);
    // a blank cell comes first from A to Z, as with a click on the heading: from Z to A the texts do
    var top = function () { return flatRows().slice(0, 2).map(function (r) { var c = r.querySelector('.journal-field-cell[data-toggle-key="nextstep"]'); return c ? xText(c) : ''; }); };
    var want2 = JSON.stringify([MARK, RESUME]), is2 = function () { return JSON.stringify(top()) === want2; };
    snipAct('sort', 'Next step|desc'); await until(is2, 4000); var s1 = top();
    snipAct('sort', 'PROTOCOL NO.|asc'); await until(function () { return !is2(); }, 4000); await sleep(150); var s2 = top();
    snipAct('sort', 'Todo|desc'); await until(is2, 4000); var s3 = top();
    rec('NB-sort', JSON.stringify(s1) === want2 && JSON.stringify(s2) !== want2 && JSON.stringify(s3) === want2, JSON.stringify([s1, s2, s3, cards().map(textOfCard)]));
  };
  S.text_snipagg = async function () {
    await until(function () { var e = document.getElementById('nxagg'); return !!e && !/distinct/.test(e.textContent); }, 5000);
    var e = document.getElementById('nxagg'), t = e ? e.textContent.trim() : 'no snippet: ' + document.getElementById('reportSnippetOutput').innerHTML.slice(0, 200);
    rec('NB-distinct', /^\[NaN\] \[NaN\] \[[1-9][0-9]*\]$/.test(t), t);
  };
  S.textsetup_words = async function () {
    var st = function (f, tg) { return { viewOptions: { journalEnabled: true, journalFields: f, journalToggles: tg || [{ key: 'done', label: 'Done' }] } }; };
    var w = function (a, b, k) {
      var r = JR._pnbScRows({ state: a, authorized: 'public', tags: [], enc: false }, b, 'public', [], false).filter(function (x) { return x.key === 'viewOptions.' + (k || 'journalFields'); });
      return r.length ? r[0].k + ': ' + r[0].v : 'no row';
    };
    var t = { key: 'nextstep', type: 'text', label: 'Next step' }, l = { key: 'reviewer', type: 'lookup', label: 'Reviewer', source: 'P.NAME:ID' }, p = { key: 'status', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'A' }] };
    var got = {
      swap: w(st([t, l]), st([t, p])),
      ren: w(st([t, l]), st([jQuery.extend({}, t, { label: 'Plan', oldLabels: ['Next step'] }), l])),
      chg: w(st([t, l]), st([t, jQuery.extend({}, l, { source: 'P.NAME' })])),
      order: w(st([t, l]), st([l, t])), first: w({ viewOptions: { journalEnabled: true } }, st([l])), none: w(st([t]), st([t])),
      tog: w(st([t]), st([t], [{ key: 'done', label: 'Done' }, { key: 'sent', label: 'Sent' }]), 'journalToggles')
    };
    rec('NW-save', JSON.stringify(got) === JSON.stringify({
      swap: 'View Options: Journal columns: adds Status (pick list); removes Reviewer (lookup)', ren: 'View Options: Journal columns: renames Next step \u2192 Plan',
      chg: 'View Options: Journal columns: changes Reviewer (lookup)', order: 'View Options: Journal columns: their order changed',
      first: 'View Options: Journal columns: adds Reviewer (lookup)', none: 'no row', tog: 'View Options: Journal row toggles: adds Sent' }), JSON.stringify(got));
    // the key changed in the setup: what is recorded under the saved one, by its kinds; no key ticked: the lock
    await openSetup();
    var box = function (name) { return Array.prototype.filter.call(document.querySelectorAll('#journalRowConfig input[type="checkbox"]'), function (b) { return (b.value === name || b.getAttribute('data-column') === name || b.getAttribute('data-col') === name); })[0]; };
    var warn = function () { return Array.prototype.map.call(document.querySelectorAll('#journalRowConfig .journal-rowcfg-keywarn'), function (d) { return d.textContent; }).join(' | '); };
    var b2 = box('PROTOCOL TYPE'), b1 = box('PROTOCOL NO.');
    if (!b2 || !b1) { rec('NW-kinds', false, 'no key boxes: ' + document.getElementById('journalRowConfig').innerHTML.slice(0, 600)); return; }
    clickEl(b2); await until(function () { return /recorded under that key/.test(warn()); }, 3000);
    var k1 = warn();
    rec('NW-kinds', / 7 pick-list or text values/.test(k1), k1);
    clickEl(b1); await sleep(300);
    var lock = document.getElementById('journalRowCfgLock');
    rec('NW-lock', /^Choose the row key first: these columns need it/.test(lock.textContent) && lock.getClientRects().length > 0, lock.textContent);   // (2026-12-24, jopts) the parts have names, no numbers
  };
  S.textsetup_nest = async function () {
    await openSetup();
    var names = window.Penumbra.journalHost.nestedColumns(), warn = document.querySelector('#journalRowConfig .journal-toggle-warn, #journalToggleWarn');
    var txt = document.getElementById('journalRowConfig').textContent.replace(/\s+/g, ' '), m = /A nested table has a column named.{0,160}/.exec(txt);
    rec('NW-nest', names.indexOf('REVIEWED') >= 0 && !!m && /\u201cReviewed\u201d/.test(m[0]) && /rename this toggle/.test(m[0]), JSON.stringify([names, m && m[0], warn && warn.id]));
  };
  // every theme: the words in an empty cell on a plain and a striped row and on a card, and Save in the box, at 4.5:1 or better
  function rgbOf(c) { var m = /rgba?\(([\d.]+), ?([\d.]+), ?([\d.]+)(?:, ?([\d.]+))?\)/.exec(c); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; }
  function over(f, b, op) { var a = f[3] * (op === undefined ? 1 : op); return [0, 1, 2].map(function (i) { return f[i] * a + b[i] * (1 - a); }).concat([1]); }
  function groundOf(el) { var st = []; for (var e = el; e; e = e.parentElement) { var c = rgbOf(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { st.push(c); if (c[3] === 1) break; } } var g = [255, 255, 255, 1]; for (var i = st.length - 1; i >= 0; i--) g = over(st[i], g); return g; }
  function lum(c) { var v = c.slice(0, 3).map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function ghost(b) { var s = getComputedStyle(b, '::after'), g = groundOf(b); return ratio(over(rgbOf(s.color), g, parseFloat(s.opacity)), g); }
  // the page wears a theme as applyTheme puts it on: its class (none for the default), .is-dark, .registry-theme
  function wear(base, id) { var r = (window.__THEMEROWS || {})[id] || [false, false]; document.body.className = base + (id === 'theme-default' ? '' : ' ' + id) + (r[0] ? ' is-dark' : '') + (r[1] ? ' registry-theme' : ''); }
  S.text_cards_contrast = async function () {
    var st = document.createElement('style'); st.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'; document.head.appendChild(st);
    var base = document.body.className.replace(/\btheme-\S+/g, '').trim(), low = [], rows = 0, seen = {};
    var es = Array.prototype.filter.call(document.querySelectorAll('#resultsTable .journal-field-cell.is-empty[data-toggle-key="nextstep"]'), function (b) { return b.getClientRects().length; }).slice(0, 4);
    await cardsOn({ title: 'PROTOCOL NO.', pill: SENT.toUpperCase(), fields: [XSENT.toUpperCase()] }); await sleep(200);
    var cs = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .journal-field-cell.is-empty[data-toggle-key="nextstep"]'), function (b) { return b.getClientRects().length; }).slice(0, 1);
    window.Penumbra.cards.set('table'); await sleep(300);
    window.__THEMES.forEach(function (id) {
      wear(base, id);
      es.forEach(function (b, i) { var r = ghost(b); rows++; seen[id] = Math.min(seen[id] || 99, r); if (r < 4.5) low.push(id + ' row ' + i + ' ' + r.toFixed(2)); });
    });
    await cardsOn({ title: 'PROTOCOL NO.', pill: SENT.toUpperCase(), fields: [XSENT.toUpperCase()] }); await sleep(200);
    cs = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .journal-field-cell.is-empty[data-toggle-key="nextstep"]'), function (b) { return b.getClientRects().length; }).slice(0, 1);
    window.__THEMES.forEach(function (id) {
      wear(base, id);
      cs.forEach(function (b) { var r = ghost(b); rows++; if (r < 4.5) low.push(id + ' card ' + r.toFixed(2)); });
    });
    rec('NA-ghost', es.length >= 2 && cs.length === 1 && window.__THEMES.length >= 15 && !low.length, JSON.stringify({ themes: window.__THEMES.length, cells: es.length, cards: cs.length, low: low }));
    document.body.className = base; window.Penumbra.cards.set('table');
  };
  // ---- round 1's fixes: a load during a save, an emoji cut in two, the toggles' history and names, a Notes cell's focus ----
  function lone(s) { return /[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(String(s == null ? '' : s)); }
  S.text_load = async function () {
    // a save on its way; a colleague's newer value comes with a load; the save fails: theirs shows, not the one from before
    var F = window.Penumbra.fields, back = fake(SF, function () { return { after: 1200, status: 500, json: { status: 'error', message: 'No.' } }; });
    F.setField(K[3], 'nextstep', 'Mine, on its way'); await sleep(60);
    setServer('nextstep', K[3], 'Theirs, meanwhile');
    var n0 = window.__ajaxLog.length;
    window.Penumbra.journalHost.reload({ quiet: true });
    await sleep(500);
    var during = xText(xCell(K[3])), read = window.__ajaxLog.slice(n0).filter(function (u) { return /action=toggles/.test(String(u)); }).length;
    await until(function () { return xText(xCell(K[3])) !== 'Mine, on its way'; }, 4000); await sleep(100); back();
    rec('NT-load', read > 0 && during === 'Mine, on its way' && xText(xCell(K[3])) === 'Theirs, meanwhile' && F.valueOf('nextstep', K[3]) === 'Theirs, meanwhile', JSON.stringify([read, during, xText(xCell(K[3])), F.valueOf('nextstep', K[3])]));
    await noToasts();
  };
  S.text_emoji = async function () {
    // the row menu's note is cut at 24 characters: here in the middle of an emoji
    setServer('nextstep', K[3], new Array(23).join('a') + '\ud83d\ude00 and more');
    await quietReload(function () { return /and more$/.test(String(window.Penumbra.fields.valueOf('nextstep', K[3]))); });
    rclick(xCell(K[3])); await until(function () { return !!menuEl(); }, 3000); await sleep(150);
    var it = actItem('field-nextstep'); if (it) { clickEl(it); await until(function () { return !!subItem('Edit' + ELL); }, 3000); it = subItem('Edit' + ELL); }
    var said = it ? it.textContent : ''; closeMenu(); await sleep(100);
    rec('NT-cut', /a{22}\u2026/.test(said) && !lone(said), JSON.stringify(said));
    // two lines pasted with room for one character more: no half of the emoji that stands there
    await xOpen(E2); xIn().value = new Array(494).join('b'); xIn().setSelectionRange(493, 493);
    var dt = new DataTransfer(); dt.setData('text/plain', 'c\nddd' + 'c\ud83d\ude00\ne');
    var pe = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    if (!pe.clipboardData || !pe.clipboardData.getData('text/plain')) Object.defineProperty(pe, 'clipboardData', { value: dt });   // a made-up one is empty in Firefox
    xIn().dispatchEvent(pe); await sleep(60);
    var v = xIn().value;
    rec('NT-paste', v.length === 499 && /bc dddc$/.test(v) && !lone(v), JSON.stringify([v.length, v.slice(-10)]));
    if (xIn()) { xIn().value = ''; xKeyIf('Escape'); } await sleep(100);
  };
  S.text_tghist = async function () {
    // a toggle's history that could not be read says so, and the next look asks again
    var bx = document.querySelector('#resultsTable .journal-toggle-box[data-row-key="' + CSS.escape(K[3]) + '"]');
    var pop = function () { var p = document.getElementById('pnbToggleHistPop'); return p && p.style.display !== 'none' ? p.textContent : ''; };
    var asks = 0, back = fake(/action=toggle_history&/, function () { asks++; return { status: 500, json: { status: 'error' } }; });
    bx.scrollIntoView({ block: 'center' }); bx.focus(); await until(function () { return asks > 0; }, 3000); await sleep(300);
    var s1 = pop(); bx.blur(); await sleep(400); back();
    back = fake(/action=toggle_history&/, function () { asks++; return { status: 200, json: { status: 'success', events: [{ by: 'kim', at: '2026-10-01 09:00:00', state: 1, bulk: false }] } }; });
    bx.focus(); await until(function () { return asks > 1; }, 3000); await sleep(300); back();
    var s2 = pop();
    rec('NT-tghist', /could not be loaded/.test(s1) && !/No changes recorded/.test(s1), JSON.stringify([asks, s1]));
    rec('NT-tghist-again', asks === 2 && /kim/.test(s2), JSON.stringify([asks, s2]));
    bx.blur(); await sleep(200);
  };
  S.text_notesfocus = async function () {
    // a refresh brings another note on the row: the keyboard stays on its Notes button
    var nb = function () { return document.querySelector('#resultsTable .journal-notes-btn[data-row-key="' + CSS.escape(K[3]) + '"]'); }, b0 = nb(), J = window.__J;
    if (!b0) { rec('NC-notes', false, 'no Notes button'); return; }
    b0.scrollIntoView({ block: 'center' }); b0.focus(); var on0 = act() === b0;
    J.counts[K[3]] = 3; J.notes[K[3]].push({ ID: 903, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K[3], NOTE_TEXT: 'And another.', CREATED_BY: 'kim', CREATED_AT: '2026-12-23 09:00:00', PARENT_ID: null });
    window.Penumbra.loadJournalRowNotes();
    await until(function () { var b = nb(); return !!b && b !== b0; }, 4000); await sleep(200);
    rec('NC-notes', on0 && nb() !== b0 && act() === nb() && nb().textContent.trim().charAt(0) === '3', JSON.stringify([on0, nb() !== b0, act() && act().className, nb().textContent.trim()]));
  };
  S.textsetup_who = async function () {
    // the who and when switch: what it says, and the names it brings into play; a tracking column's change refreshes the toggles' line
    var JH = window.Penumbra.journalHost, W = function () { var w = document.getElementById('journalToggleWarn'); return w ? w.textContent : ''; };
    var fld = function (k) { return window._penumbraJournalFields.filter(function (f) { return f.key === k; })[0]; };
    await openSetup();
    var whos = function (on) { Array.prototype.forEach.call(document.querySelectorAll('#journalRowConfig .jrc-row .journal-who-cb'), function (b) { if (b.checked !== on) { b.checked = on; $(b).trigger('change'); } }); }, l0 = fld('nextstep').label;   // (2026-12-28, whowhen) each column's own two
    fld('nextstep').label = 'Reviewed by'; JH.nameWarn(); var off = W();
    whos(true); await sleep(150);
    var on = W(), st = document.getElementById('journalToggleStatus').textContent;
    whos(false); await sleep(150);
    var off2 = W(), st2 = document.getElementById('journalToggleStatus').textContent;
    fld('nextstep').label = l0;
    rec('NS-who-warn', !/who and when column beside/.test(off) && /Reviewed by.*who and when column beside.*Reviewed/.test(on) && !/who and when column beside/.test(off2), JSON.stringify([off, on, off2]));
    rec('NS-who-status', /The table now has a column .+ set on: the day each row was set\./.test(st) && /^The column .+ set on is off\. The day each row was set is still kept: hover its cell\.$/.test(st2.trim()), JSON.stringify([st, st2]));
    var t0 = window._penumbraJournalToggles[0], tl = t0.label;
    t0.label = 'Next step'; JH.nameWarn(); var w1 = W();
    clickEl(defRow('nextstep').querySelector('.journal-field-def-remove')); await sleep(200);
    var w2 = W(); t0.label = tl;
    rec('NS-warn-follows', /also the name of a text column/.test(w1) && !/also the name of a text column/.test(w2), JSON.stringify([w1, w2]));
  };
  // ---- the last ones: histories after a heading's Set and across a report switch, half an emoji, Save under the pointer ----
  S.text_histbulk = async function () {
    // the card open while a heading's Set is on its way: its list is dropped with the save and asked for again
    var asks = 0, evs = function (t) { return { status: 'success', events: [{ by: 'kim', at: '2026-12-17 09:00:00', from: '', to: t, bulk: false }] }; };
    var back = fake(FHI, function (o, n) { asks++; return { after: 30, json: evs(n === 1 ? 'The old list' : 'The new list') }; });
    var vals = {}; vals[K[3]] = 'Set together'; vals[K[5]] = 'Set together';
    var noLoad = fake(/action=toggles/, function () { return { status: 500, json: { status: 'error', message: 'No.' } }; });   // the reload after the save fails: the card is asked again all the same
    var c = xCell(K[3]); c.focus(); await until(histUp, 2000); await sleep(200);
    var t1 = document.getElementById('pnbFieldHistPop').textContent, a1 = asks;
    window.Penumbra.fields.setFieldsBulk('nextstep', vals, 'set to \u201CSet together\u201D');
    await until(function () { return xText(xCell(K[5])) === 'Set together'; }, 4000); await sleep(400);
    var t2 = document.getElementById('pnbFieldHistPop').textContent; noLoad(); back();
    rec('NT-hist-bulk', a1 === 1 && /The old list/.test(t1) && asks === 2 && histUp() && /The new list/.test(t2) && !/The old list/.test(t2), JSON.stringify([a1, asks, histUp(), t2.slice(0, 160)]));
    xCell(K[3]).blur(); await sleep(400); await noToasts();
  };
  S.text_histswitch = async function () {
    // an answer asked for before the report was switched is not the next report's
    var asks = 0, evs = function (t) { return { status: 'success', events: [{ by: 'kim', at: '2026-12-17 09:00:00', from: '', to: t, bulk: false }] }; };
    var back = fake(FHI, function (o, n) { asks++; return n === 1 ? { after: 900, json: evs('The other report') } : { after: 30, json: evs('This report') }; });
    var c = xCell(K[5]); c.focus(); await until(function () { return asks === 1; }, 2000); await sleep(60);
    window.Penumbra.fields.reset(); c.blur();
    var up = histUp();
    await quietReload(function () { return !!window.Penumbra.fields.valueOf('nextstep', K[5]); });
    await sleep(1000);
    c = xCell(K[5]); c.focus(); await until(histUp, 2000); await sleep(300);
    var t = document.getElementById('pnbFieldHistPop').textContent; back();
    rec('NT-hist-switch', !up && asks === 2 && /This report/.test(t) && !/The other report/.test(t), JSON.stringify([up, asks, t.slice(0, 160)]));
    c.blur(); await sleep(400);
  };
  S.text_lone = async function () {
    // half an emoji anywhere in a text goes: PHP cannot read a request that holds one
    var ct = window.Penumbra.fields._internals.cleanText;
    var got = [ct('a\ud83d b'), ct('\ude00x'), ct('ok \ud83d\ude00\ude01!'), ct('\ud83d\ude00'), ct('\ud83d'), ct('\ud83d\ud83d\ude00'), ct('\udb40\udc00a')];
    rec('NT-lone', JSON.stringify(got) === JSON.stringify(['a b', 'x', 'ok \ud83d\ude00!', '\ud83d\ude00', '', '\ud83d\ude00', '\udb40\udc00a']), JSON.stringify(got));
    var n0 = window.__ajaxLog.length, sent = null, back = fake(SF, function (o) { sent = String(o.data); return null; });
    await xOpen(E4); xIn().value = 'Half \ud83d here'; xKeyIf('Enter');
    await until(function () { return sent !== null; }, 3000); await sleep(300); back();
    rec('NT-lone-sent', sent !== null && !lone(JSON.parse(sent).value) && xServer(E4) === 'Half  here', JSON.stringify([sent, xServer(E4)]));
    await noToasts();
  };
  // every theme: Save in the box, its words under the pointer at 4.5:1 or better (main.css's :hover rules, copied for a class;
  // Neon Pulse's Save at rest is an accepted exception)
  S.text_cards_contrast_save = async function () {
    var st = document.createElement('style'), css = '*, *::before, *::after { transition: none !important; animation: none !important; }\n', n = 0;
    Array.prototype.forEach.call(document.styleSheets, function (sh) {
      var rs; try { rs = sh.cssRules; } catch (e) { return; }
      Array.prototype.forEach.call(rs || [], function (r) { if (r.selectorText && r.selectorText.indexOf(':hover') >= 0) { css += r.cssText.split(':hover').join('.hovnow') + '\n'; n++; } });
    });
    await xOpen(E2); xIn().value = 'Some text'; xIn().dispatchEvent(new Event('input', { bubbles: true })); await sleep(60);
    st.textContent = css; document.head.appendChild(st);
    var b = Array.prototype.filter.call(document.querySelectorAll('button'), function (x) { return x.textContent.trim() === 'Save' && x.getClientRects().length; })[0];
    if (!b) { rec('NA-save', false, 'no Save button'); return; }
    var base = document.body.className.replace(/\btheme-\S+/g, '').trim(), low = [], plain = [];
    var own = document.createElement('button'); own.className = 'pnb-btn pnb-btn-primary'; own.textContent = 'Save'; document.body.appendChild(own);
    window.__THEMES.forEach(function (id) {
      wear(base, id);
      var r0 = ratio(rgbOf(getComputedStyle(b).color), groundOf(b));
      var hov = function (x) { for (var e = x; e; e = e.parentElement) e.classList.add('hovnow'); var v = ratio(rgbOf(getComputedStyle(x).color), groundOf(x)); for (e = x; e; e = e.parentElement) e.classList.remove('hovnow'); return v; };
      var r = hov(b), rb = hov(own);   // the app's own primary button, hovered in the same theme: three themes are at 3.6 to 4.3 there
      if (r0 < 4.5) plain.push(id + ' ' + r0.toFixed(2));
      if (r < 4.5 && r < rb - 0.05) low.push(id + ' ' + r.toFixed(2) + ' (the app\u2019s ' + rb.toFixed(2) + ')');
    });
    document.body.className = base; st.remove(); own.remove();
    rec('NA-save', n > 50 && window.__THEMES.length >= 15 && !b.disabled && !low.length && !plain.length, JSON.stringify({ rules: n, hovered: low, plain: plain }));
    if (xIn()) { xIn().value = ''; xKeyIf('Escape'); } await sleep(100);
  };
  // a toggle's built-in total goes by the name it shows (the schedule part's find): "Count me" renamed "Done" has none, and one
  // called "Count me" now has it, whatever each was called first
  //FIXTURE-BEGIN
      if (S === 'text_tgtotal') {
        window.penumbra_vars.totalExemptions = ['COUNT'];
        st.viewOptions.journalToggles = [{ key: 'count_me', label: 'Done', oldLabels: ['Count me'] }, { key: 'done', label: 'Count me', oldLabels: ['Done'] }];
      }
  //FIXTURE-END
  S.text_tgtotal = async function () {
    var f = JR.penumbraInheritedSummaryForName, got = ['__JOURNAL_TOGGLE__COUNT_ME', '__JOURNAL_TOGGLE__DONE', '__JOURNAL_FIELD__NEXTSTEP', 'HEAD_COUNT', 'PI'].map(function (n) { return f ? f(n) : 'no hook'; });
    rec('NT-tgtotal', JSON.stringify(got) === JSON.stringify([null, 'sum', null, 'sum', null]), JSON.stringify(got));
  };
  // ---- the fresh readers' findings: the box and the lists (e09), the setup and the save dialog (e0a, patch_setup) ---------
  async function ssoDone(ok) { var d = sso(), s = d && d.querySelector('.sso-status'); if (ok && s) { s.classList.add('is-on', 'is-success'); await sleep(350); } if (d) clickEl(document.getElementById('ssoCloseBtn')); }   // "Signed back in" stands a moment before anyone closes it
  var LKRE = /get_autofill_values\.php/, NO500 = { status: 'error', message: 'No.' };
  S.lookup_signin = async function () {
    // the dialog closed with nobody signed in: the box is back, and does not search (that opened the dialog again, every time)
    var out = true, asks = 0, back = fake(LKRE, function () { asks++; return out ? { status: 0, net: true } : null; });
    await lOpen(K[1]); xTypeIf('smith'); await until(function () { return !!sso(); }, 4000); await sleep(200);
    var up = !!sso(); ssoDone(false); await until(function () { return !sso(); }, 2000); await sleep(1500);
    var r = { up: up, again: !!sso(), box: !!xBox(), v: xIn() && xIn().value, asks: asks };
    rec('NL-signin-closed', r.up && !r.again && r.box && r.v === 'smith' && asks === 1, JSON.stringify(r));
    if (sso()) { ssoDone(false); await sleep(400); }
    // Save there: it asks once more, the dialog is back, and "keeps it as typed" is not offered (that save would be refused too)
    var n0 = posts(); xKeyIf('Enter'); await until(function () { return !!sso(); }, 4000); await sleep(200); var upE = !!sso(); ssoDone(false); await sleep(500);
    rec('NL-signin-twice', upE && !!xBox() && xIn().value === 'smith' && posts() === n0 && !/no ID/.test(xSays()), JSON.stringify([upE, !!xBox(), posts() - n0, xSays(), asks]));
    if (sso()) { ssoDone(false); await sleep(400); }
    // signed in this time: the matches come by themselves
    xTypeIf('smithe'); await until(function () { return !!sso(); }, 4000); await sleep(200);
    var up2 = !!sso(); out = false; ssoDone(true); await until(function () { return !!xList(); }, 4000); await sleep(150);
    rec('NL-signin-done', up2 && !sso() && JSON.stringify(xList()) === JSON.stringify([WAY]), JSON.stringify([up2, !!sso(), xList(), xSays(), asks]));
    back(); await lCloseBox();
  };
  S.lookup_wait = async function () {
    // a match picked from the list while a Save waits for another text's matches: that Save is off, the pick is in the text
    await lOpen(K[1]); await lSearch('smith'); var l0 = xList();
    lm('slow'); var n0 = posts(), a0 = lAsks().length;
    xTypeIf('Doe, Pat'); await until(function () { return lAsks().length > a0; }, 2000); xKeyIf('Enter'); await sleep(60);
    var w = xSays(), inst = jQuery(xIn()).autocomplete('instance'), jane = { label: JANE, value: JANE, pnbId: '001234' };
    inst._trigger('select', null, { item: jane }); xIn().value = JANE; await sleep(1100); lm('');
    var r = { open: !!xBox(), v: xIn() && xIn().value, sent: posts() - n0 };
    xKeyIf('Enter'); await until(function () { return posts() > n0; }, 3000); await sleep(200);
    rec('NL-pick-off', !!l0 && l0.length > 1 && w === 'Saves when the matches arrive\u2026' && r.open && r.v === JANE && r.sent === 0 && lastPost().value === '001234' + US + JANE, JSON.stringify([l0, w, r, lastPost()]));
    await lCloseBox(); await noToasts();
    // ...also when the match picked reads as the text does (two of that name): nothing goes out by itself
    await lOpen(K[1]); lm('slow'); n0 = posts(); a0 = lAsks().length;
    xTypeIf(JOHN); await until(function () { return lAsks().length > a0; }, 2000); xKeyIf('Enter'); await sleep(60);
    w = xSays(); jQuery(xIn()).autocomplete('instance')._trigger('select', null, { item: { label: JOHN, value: JOHN, pnbId: '009999' } }); await sleep(1100); lm('');
    r = { open: !!xBox(), v: xIn() && xIn().value, sent: posts() - n0, says: xSays() };
    xKeyIf('Enter'); await until(function () { return posts() > n0; }, 3000); await sleep(200);
    rec('NL-pick-twin', w === 'Saves when the matches arrive\u2026' && r.open && r.sent === 0 && r.says === 'From the list (ID 009999).' && lastPost().value === '009999' + US + JOHN, JSON.stringify([w, r, lastPost()]));
    await lCloseBox(); await noToasts();
    // two failed searches and a third one on its way: Save waits for it, and has the ID
    var mode = 1, back = fake(LKRE, function () { return mode === 1 ? { status: 500, json: { error: 'A database error occurred.' } } : { wait: 600 }; });
    await lOpen(E2); xTypeIf('Doe, Pat'); await sleep(20); xKeyIf('Enter'); await sleep(300); xKeyIf('Enter'); await sleep(300);
    var s2 = xSays(), n1 = posts(); mode = 2;
    jQuery(xIn()).autocomplete('search', 'Doe, Pat'); await sleep(80); xKeyIf('Enter'); await sleep(150);
    var mid = posts() - n1, s3 = xSays();
    await until(function () { return posts() > n1; }, 3000); await sleep(200); back();
    rec('NL-third', /Save keeps it as typed, with no ID\.$/.test(s2) && mid === 0 && s3 === 'Saves when the matches arrive\u2026' && lastPost().value === '002222' + US + 'Doe, Pat', JSON.stringify([s2, mid, s3, lastPost()]));
    await lCloseBox(); await noToasts();
    // Save pressed with the mouse, two people of the name: the list is there to pick from
    lm('slow'); var n2 = posts(), a2 = lAsks().length;
    await lOpen(E5); xTypeIf(JOHN); await until(function () { return lAsks().length > a2; }, 2000);
    var sv = xBox().querySelector('.pnb-textbox-save');
    sv.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window })); sv.focus(); clickEl(sv);
    await sleep(1100); lm('');
    rec('NL-mouse-twins', posts() === n2 && !!xList() && xList().length === 2 && /^More than one match reads that/.test(xSays()), JSON.stringify([posts() - n2, xList(), xSays()]));
    await lCloseBox();
  };
  S.text_undotwo = async function () {
    // Undo after two quick saves of one cell gives back what it held before the first
    var F = window.Penumbra.fields, back = fake(SF, function () { return { wait: 150 }; });
    F.setField(K[3], 'nextstep', 'One'); await sleep(40); F.setField(K[3], 'nextstep', 'Two'); await sleep(900); back();
    var c = cardWith('It was'), t = c ? c.textContent : '', b = toastBtn('Undo'), s0 = xServer(K[3]);
    if (b) clickEl(b); await sleep(500);
    rec('NT-undo-first', s0 === 'Two' && /It was \u201CCall the PI\u201D/.test(t) && xServer(K[3]) === 'Call the PI' && xText(xCell(K[3])) === 'Call the PI', JSON.stringify([s0, t, xServer(K[3]), xText(xCell(K[3]))]));
    await noToasts();
    // the first stored, the second refused: the one stored is said, with its Undo
    back = fake(SF, function (o, n) { return n === 1 ? { wait: 100 } : n === 2 ? { after: 400, status: 500, json: NO500 } : null; });
    F.setField(K[5], 'nextstep', 'One'); await sleep(40); F.setField(K[5], 'nextstep', 'Two'); await sleep(1200); back();
    var c2 = cardWith('It was'), t2 = c2 ? c2.textContent : '', cell2 = xText(xCell(K[5])), ed = !!toastBtn('Edit it again');
    b = toastBtn('Undo'); if (b) clickEl(b); await sleep(500);
    rec('NT-undo-half', cell2 === 'One' && ed && /Saved \u201COne\u201D/.test(t2) && /It was \u201CCall the PI\u201D/.test(t2) && xServer(K[5]) === 'Call the PI', JSON.stringify([cell2, ed, t2, xServer(K[5])]));
    await noToasts();
  };
  S.text_reloadfail = async function () {
    // the values are read again while a save is on its way, and that save fails: the cell shows what the row holds by then, and the text is kept
    var F = window.Penumbra.fields, W = function (k) { return [xText(xCell(k)), F.valueOf('nextstep', k), xServer(k)]; };
    var back = fake(SF, function () { return { after: 900, status: 500, json: NO500 }; }), read = 0, unread = fake(/action=toggles/, function () { read++; return null; });
    F.setField(K[3], 'nextstep', 'Mine'); await sleep(60); setServer('nextstep', K[3], 'Theirs', 'pat');
    window.Penumbra.journalHost.reload({ quiet: true }); await sleep(450); var mid = xText(xCell(K[3])), r1 = read;
    await sleep(900); var a = W(K[3]), t1 = toastText(); await noToasts(); await xOpen(K[3]); var bx = xIn() ? xIn().value : null, says = xSays(); await lCloseBox();
    rec('NT-reload-fail', r1 === 1 && mid === 'Mine' && JSON.stringify(a) === '["Theirs","Theirs","Theirs"]' && /could not be saved|No\./.test(t1) && bx === 'Mine' && /^Not saved yet/.test(says), JSON.stringify([r1, mid, a, t1.slice(0, 160), bx, says]));
    // the same, and nobody else has touched the row
    F.setField(K[5], 'nextstep', 'Mine too'); await sleep(60); window.Penumbra.journalHost.reload({ quiet: true }); await sleep(1400); var b = W(K[5]);
    rec('NT-reload-fail-own', JSON.stringify(b) === '["Call the PI","Call the PI","Call the PI"]', JSON.stringify(b)); await noToasts(); unread(); back();
    // a save that lands while the values are being read: the older answer does not put the old value back
    var ax = jQuery.ajax, older = null;
    jQuery.ajax = function (a) {   // the values as they were when they were asked for, handed over 700 ms later
      var p = ax.apply(this, arguments); if (!/action=toggles/.test(String((a && a.url) || a))) return p;
      var d = jQuery.Deferred(); p.then(function (r) { var g = arguments; older = JSON.stringify(((r || {}).fields || {}).nextstep || {}).indexOf('Landed') < 0; setTimeout(function () { d.resolve.apply(d, g); }, 700); }, function () { d.reject.apply(d, arguments); });
      return d.promise();
    };
    window.Penumbra.journalHost.reload({ quiet: true }); await sleep(200); jQuery.ajax = ax;
    F.setField(K[5], 'nextstep', 'Landed'); await sleep(1300); var c = W(K[5]);
    rec('NT-reload-late', older === true && JSON.stringify(c) === '["Landed","Landed","Landed"]', JSON.stringify([older, c])); await noToasts();
  };
  S.text_clashline = async function () {
    // a text a conflict turned away: the box says what the row holds now, or that it was cleared
    setServer('nextstep', K[3], 'Theirs', 'pat'); await xSaveAs(K[3], 'Mine'); await noToasts();
    await xOpen(K[3]); var a = { v: xIn() && xIn().value, says: xSays() };
    xKeyIf('Enter'); await sleep(500); var p = lastPost();
    rec('NT-clash-line', a.v === 'Mine' && /^Not saved yet: the row now holds .?Theirs.?\. Save puts this one there instead\.( 4 of 500 characters)?$/.test(a.says) && p.value === 'Mine' && p.prev === 'Theirs' && xServer(K[3]) === 'Mine', JSON.stringify([a, p]));
    await noToasts();
    setServer('nextstep', K[5], null); await xSaveAs(K[5], 'Mine too'); await noToasts(); await xOpen(K[5]);
    rec('NT-clash-cleared', !!xIn() && xIn().value === 'Mine too' && xSays().replace(/ 8 of 500 characters$/, '') === 'Not saved yet: the row was cleared since. Save puts this one there.', JSON.stringify([xIn() && xIn().value, xSays()]));
    await lCloseBox(); await lCloseBox(); await noToasts();
    // a box opened over a save on its way, and the answer is a conflict: its next save goes out against what the row holds
    setServer('nextstep', K[7], 'Newer', 'pat');
    var back = fake(SF, function (o, n) { return n === 1 ? { wait: 500 } : null; });
    await xOpen(K[7]); xTypeIf('Quick one'); await sleep(20); xKeyIf('Enter'); await sleep(60);
    await xOpen(K[7]); var v0 = xIn() && xIn().value; await until(function () { return /the row now holds/.test(xSays()); }, 5000);
    var r = { v0: v0, v: xIn() && xIn().value, says: xSays() };
    xKeyIf('Enter'); await sleep(500); back();
    rec('NT-box-over', v0 === 'Quick one' && r.v === 'Quick one' && /the row now holds .?Newer/.test(r.says) && lastPost().value === 'Quick one' && lastPost().prev === 'Newer' && xServer(K[7]) === 'Quick one', JSON.stringify([r, lastPost(), xServer(K[7])]));
    await noToasts();
  };
  S.text_listover = async function () {
    // a list opened over a save that then fails: the same option picked again is saved
    var F = window.Penumbra.fields, one = function (o, n) { return n === 1 ? { after: 400, status: 500, json: NO500 } : null; };
    var opt = function (id) { return window._penumbraJournalFields[0].options.filter(function (x) { return x.id === id; })[0].label; };
    var back = fake(SF, one);
    F.setField(E5, 'status', 'o2'); await sleep(60); clickEl(flatCellFor(E5)); await until(function () { return !!menuEl(); }, 2000); await sleep(600);
    var it = menuItem(opt('o2')), n0 = posts(); if (it) clickEl(it); await sleep(400); back();
    rec('NT-list-same', !!it && posts() === n0 + 1 && serverVal(E5) === 'o2' && (lastPost().prev || null) === null, JSON.stringify([!!it, posts() - n0, serverVal(E5), lastPost()]));
    await noToasts(); closeMenu(); await sleep(100);
    // ...and a newer value a reload brought under the open list is a conflict, not written over
    back = fake(SF, one);
    F.setField(E6, 'status', 'o2'); await sleep(60); clickEl(flatCellFor(E6)); await until(function () { return !!menuEl(); }, 2000); await sleep(500);
    setServer('status', E6, 'o1', 'pat'); await quietReload(function () { return F.valueOf('status', E6) === 'o1'; });
    var up = !!menuEl(); it = menuItem(opt('o3')); if (it) clickEl(it); await sleep(500); back();
    rec('NT-list-newer', up && !!it && serverVal(E6) === 'o1' && (lastPost().prev || null) === null && /Not saved: since/.test(toastText()), JSON.stringify([up, !!it, serverVal(E6), lastPost(), toastText().slice(-160)]));
    closeMenu(); await noToasts();
    // a list opened after all that, on what the row holds: a plain pick, no conflict
    back = fake(SF, one);
    F.setField(E4, 'status', 'o2'); await sleep(700); await noToasts(); setServer('status', E4, 'o2', 'pat'); await quietReload(function () { return F.valueOf('status', E4) === 'o2'; });
    clickEl(flatCellFor(E4)); await until(function () { return !!menuEl(); }, 2000); it = menuItem(opt('o3')); if (it) clickEl(it); await sleep(500); back();
    rec('NT-list-fresh', !!it && serverVal(E4) === 'o3' && lastPost().prev === 'o2', JSON.stringify([!!it, serverVal(E4), lastPost(), toastText().slice(-160)]));
    closeMenu(); await noToasts();
  };
  S.text_headkept = async function () {
    var cf = window.confirm, yes = false, said = []; window.confirm = function (m) { said.push(m); return yes; };
    // Cancel at the heading's question: the text typed for every row is still there
    await xBulkBox(); xTypeIf('For every row'); await sleep(30); xKeyIf('Enter'); await sleep(300);
    var open1 = !!xBox(); if (!open1) await xBulkBox();
    rec('NT-head-cancel', said.length === 1 && !!xIn() && xIn().value === 'For every row', JSON.stringify([said, open1, xIn() && xIn().value, xSays()]));
    await lCloseBox(); await lCloseBox();
    // a refused text of a row the heading then sets: let go
    window.__FIELD_FAIL = true; await xSaveAs(K[3], 'Refused once'); window.__FIELD_FAIL = false; await noToasts();
    yes = true; await xBulkBox(); xTypeIf('All the same'); await sleep(30); xKeyIf('Enter');
    await until(function () { return xServer(K[3]) === 'All the same'; }, 3000); await sleep(500); await noToasts();
    await xOpen(K[3]);
    rec('NT-head-letsgo', !!xIn() && xIn().value === 'All the same' && !/Not saved yet/.test(xSays()), JSON.stringify([xIn() && xIn().value, xSays()]));
    await lCloseBox(); window.confirm = cf; await noToasts();
  };
  S.text_ssoboth = async function () {
    // the sign-in ran out under one cell's save while another cell's box is open: that box is back, the refused text is named
    await xOpen(K[7]); xTypeIf('Half typed here');
    var back = fake(SF, function (o, n) { return n === 1 ? { status: 0, net: true } : null; });
    window.Penumbra.fields.setField(K[3], 'nextstep', 'Refused for the sign-in');
    await until(function () { return !!sso(); }, 3000); await sleep(300); ssoDone(true);
    await until(function () { return !sso(); }, 2000); await sleep(900); back();
    var t = toastText();
    rec('NT-sso-both', !!xIn() && xIn().value === 'Half typed here' && act() === xIn() && /Not saved: Next step for row 25403 . Exempt\. Your text is still there: open the cell to save it\./.test(t), JSON.stringify([xIn() && xIn().value, act() === xIn(), t.slice(-240)]));
    await lCloseBox(); await noToasts();
  };
  S.text_loadunknown = async function () {
    // the values could not be read, then they can and no row holds one: that is a change (the cells showed a dash)
    var F = window.Penumbra.fields, a = F.onLoad({ status: 'success', key_stale: true }, 1e9), b = F.onLoad({ status: 'success', field_ready: true, fields: {} }, 1e9 + 1), c = F.onLoad({ status: 'success', field_ready: true, fields: {} }, 1e9 + 2);
    rec('NT-load-unknown', a === true && b === true && c === false, JSON.stringify([a, b, c]));
  };
  // -- the setup
  function dbl(find) {
    var b = find(); if (!b) return false;
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1 }));
    b = find(); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 2 }));
    return true;
  }
  S.textsetup_rev = async function () {
    var JH = window.Penumbra.journalHost, W = function () { var w = document.getElementById('journalToggleWarn'); return w ? w.textContent.replace(/\s+/g, ' ') : ''; };
    var fld = function (k) { return window._penumbraJournalFields.filter(function (f) { return f.key === k; })[0]; };
    await openSetup();
    var l0 = fld('nextstep').label, p0 = fld('status').label;
    // a data column of a tracking column's name, and after a load by itself
    fld('nextstep').label = 'Protocol Type'; JH.nameWarn(); var w1 = W();
    fld('nextstep').label = l0; JH.nameWarn(); var w2 = W();
    fld('nextstep').label = 'Protocol Type'; JH.reload({ quiet: true }); await until(function () { return /already named/.test(W()); }, 4000); var w3 = W();
    fld('nextstep').label = l0; JH.nameWarn();
    rec('NR-datacol', /A data column is already named .Protocol Type. - rename this text column\./.test(w1) && !/already named/.test(w2) && /already named .Protocol Type/.test(w3), JSON.stringify([w1, w2, w3]));
    // two columns whose who and when columns would share a name: refused; one from before is warned about while they are shown
    var tw = await nameIt('status', 'Next step set');
    var whos = function (on) { Array.prototype.forEach.call(document.querySelectorAll('#journalRowConfig .jrc-row .journal-who-cb'), function (b) { if (b.checked !== on) { b.checked = on; $(b).trigger('change'); } }); }; whos(true); await sleep(120);   // (whowhen)
    fld('status').label = 'Next step set'; JH.nameWarn(); var w4 = W(); fld('status').label = p0; JH.nameWarn(); var w5 = W();
    whos(false); await sleep(120);
    rec('NR-who-twins', tw[0] === p0 && tw[1].indexOf('Its who and when column would be \u201CNext step set by\u201D, as the one beside \u201CNext step\u201D: pick another name.') === 0
      && /Next step set by. is the who and when column beside both .Next step set. and .Next step. - rename one of them/.test(w4) && !/beside both/.test(w5), JSON.stringify([tw, w4, w5]));
    // a column kept from another version; the comma's reason
    window._penumbraJournalFieldsKept = (window._penumbraJournalFieldsKept || []).concat([{ key: 'zowner', type: 'multi', label: 'Zone owner' }]);
    var kp = await nameIt('nextstep', 'Zone owner'), cm = await nameIt('nextstep', 'City, State'); window._penumbraJournalFieldsKept.pop();
    rec('NR-kept-name', kp[0] === l0 && /taken|also/.test(kp[1]) && /snippets and groupings split on it/.test(cm[1]), JSON.stringify([kp, cm]));
    // after a rename its controls carry the new name; two spaces are one in an option too
    var o1 = function () { return defRow('status').querySelector('li[data-id="o1"]'); }, i = o1().querySelector('.journal-field-opt-label');
    i.value = 'Well   under way'; $(i).trigger('change'); await sleep(60);
    var ren = await nameIt('status', 'Stage of it'), lab = [defRow('status').querySelector('.journal-field-opts').getAttribute('aria-label')].concat(['.journal-field-opt-remove', '.journal-field-opt-color', '.journal-field-opt-up', '.journal-field-opt-down'].map(function (q) { var x = o1().querySelector(q); return x ? x.getAttribute('aria-label') : null; }));
    rec('NR-labels', fld('status').options[0].label === 'Well under way' && o1().querySelector('.journal-field-opt-label').value === 'Well under way' && ren[0] === 'Stage of it'
      && JSON.stringify(lab) === JSON.stringify(['Stage of it options', 'Remove Well under way', 'Well under way colour', 'Move Well under way up', 'Move Well under way down']), JSON.stringify([fld('status').options[0], ren, lab]));
    // the line that says to save the report goes when it is saved
    var s0 = status(); window.Penumbra.fields._internals.markSaved(); var s1 = status();
    rec('NR-saved-line', /save the report/i.test(s0) && s1 === '', JSON.stringify([s0, s1]));
    await nameIt('status', p0);
  };
  S.textsetup_double = async function () {
    // the second click of a double click lands on the next one's button: one goes, not two
    window._penumbraJournalToggles.push({ key: 'sent', label: 'Sent' }, { key: 'filed', label: 'Filed' });
    await openSetup();
    var nT = function () { return document.querySelectorAll('.journal-toggle-def').length; }, nF = function () { return L0().querySelectorAll('.journal-field-def').length; };
    var liveOf = function () { return window._penumbraJournalFields.filter(function (f) { return f.key === 'status'; })[0].options.filter(function (o) { return !o.retired; }).length; };
    var a = [nT(), nF(), liveOf()];
    dbl(function () { return document.querySelector('.journal-toggle-def .journal-toggle-def-remove'); }); await sleep(120);
    dbl(function () { return defRow('status').querySelector('li:not(.is-retired) .journal-field-opt-remove'); }); await sleep(120);
    var mid = liveOf();
    dbl(function () { return L0().querySelector('.journal-field-def .journal-field-def-remove'); }); await sleep(120);
    var z = [nT(), nF()];
    rec('NR-double', a[0] >= 3 && a[1] === 2 && z[0] === a[0] - 1 && z[1] === 1 && mid === a[2] - 1, JSON.stringify([a, mid, z]));
  };
  S.textsetup_since = async function () {
    // Move N rows: a row someone set to another value since stays, and is counted
    await openSetup();
    var cf = window.confirm, body = null; window.confirm = function () { return true; };
    var back = fake(SFB, function (o) { body = typeof o.data === 'string' ? JSON.parse(o.data) : o.data; var ks = Object.keys(body.values); return { json: { status: 'success', count: Math.max(0, ks.length - 1), skipped: 1, kept: 1, changed: ks.slice(1).map(function (k) { return { row_key: k, prev: 'o4' }; }), by: 'harness' } }; });
    var st = window._penumbraFieldState.status = window._penumbraFieldState.status || {};
    [E2, E4, E5].forEach(function (k) { st[k] = { v: 'o4', by: 'kim', at: '2026-12-01 09:00:00' }; });
    window.Penumbra.fields.render(); await sleep(200);
    var b = defRow('status').querySelector('li[data-id="o4"] .journal-field-opt-move'), nm = b && b.getAttribute('aria-label'), n = b ? +(/Move (\d+)/.exec(b.textContent) || [0, 0])[1] : 0;
    if (b) clickEl(b); await until(function () { return !!actItem('move-o2'); }, 2000); var a = actItem('move-o2'); if (a) clickEl(a); await sleep(500); back(); window.confirm = cf;
    var to = body && body.undo && body.undo.to, all = to && Object.keys(to).length === n && Object.keys(to).every(function (k) { return to[k] === 'o4'; }), t = toastText();
    rec('NR-move-since', n >= 3 && all && body.undo.ts === 0 && /1 row was changed by someone since, so it was left as it is\./.test(t) && !/already/.test(t) && / to.*, from /.test(nm || ''), JSON.stringify([n, nm, body && body.undo, t.slice(-260)]));
    await noToasts();
  };
  S.textsetup_cards_look = async function () {
    // an option's new colour and a column's new name reach cards that are on screen
    await cardsOn({ title: 'PROTOCOL NO.', pill: SENT.toUpperCase(), fields: [XSENT.toUpperCase(), 'PROTOCOL TYPE'] });
    var cell = function () { return cellIn(cardAt('status', K[3]), 'status', K[3]); };
    var id = serverVal(K[3]); if (!id) { setServer('status', K[3], 'o2'); await quietReload(function () { return window.Penumbra.fields.valueOf('status', K[3]) === 'o2'; }); id = 'o2'; }
    var pill = function (c) { var p = c && c.querySelector('.pnb-pick-pill'); return p ? p.getAttribute('data-pick-color') : null; };
    var c0 = pill(cell()), n0 = cardAt('status', K[3]).textContent;
    await openSetup();
    var sel0 = defRow('status').querySelector('li[data-id="' + id + '"] .journal-field-opt-color'), was = sel0.value, nx = Array.prototype.filter.call(sel0.options, function (o) { return o.value && o.value !== was; })[0].value;
    sel0.value = nx; $(sel0).trigger('change'); await sleep(500);
    var c1 = pill(cell()), tc = pill(flatCellFor(K[3]));
    rec('NR-cards-colour', c0 === was && c1 === nx && nx !== was, JSON.stringify([was, nx, c0, c1, tc]));
    var r = await nameIt('nextstep', 'Plan of attack'); await until(function () { return cardAt('status', K[3]).textContent.indexOf('Plan of attack') >= 0; }, 3000);
    var n1 = cardAt('status', K[3]).textContent;
    rec('NR-cards-name', r[0] === 'Plan of attack' && n0.indexOf('Next step') >= 0 && n1.indexOf('Plan of attack') >= 0 && n1.indexOf('Next step') < 0, JSON.stringify([n0.slice(0, 200), n1.slice(0, 200)]));
  };
  S.text_savewords = async function () {
    // the save dialog: a column renamed and changed says both; renamed alone says that
    var st = function (f) { return { viewOptions: { journalEnabled: true, journalFields: f } }; };
    var w = function (a, b) { var r = JR._pnbScRows({ state: a, authorized: 'public', tags: [], enc: false }, b, 'public', [], false).filter(function (x) { return x.key === 'viewOptions.journalFields'; }); return r.length ? r[0].v : 'no row'; };
    var p = { key: 'status', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'A' }] };
    var q = jQuery.extend(true, {}, p, { label: 'Stage', oldLabels: ['Status'] }), q2 = jQuery.extend(true, {}, q); q2.options.push({ id: 'o2', label: 'B' });
    var both = w(st([p]), st([q2])), ren = w(st([p]), st([q]));
    rec('NR-save-both', /renames Status \u2192 Stage/.test(both) && /changes Stage \(pick list\)/.test(both) && ren === 'renames Status \u2192 Stage', JSON.stringify([both, ren]));
  };
  S.text_snipbtn_comma = async function () {
    // a button that groups by a toggle with a comma in its name
    await openSetup();
    var i = document.querySelector('.journal-toggle-def .journal-toggle-def-label'); i.value = 'Done, checked'; $(i).trigger('change'); await sleep(300);
    var by = function () { var g = JR.buildStateObject(); return String(g.groupBy == null ? '' : g.groupBy); };
    snipAct('group_by', 'Done, checked'); await until(function () { return bandNames().length > 0; }, 5000); await sleep(250);
    rec('NR-comma-group', bandNames().length >= 1 && /^__JOURNAL_TOGGLE__\w+$/.test(by()), JSON.stringify([bandNames(), by(), cards().map(textOfCard)]));
    JR.removeGrouping(); await sleep(300);
  };
  S.text_noteswitch = async function () {
    // the report saved as a copy with a note box open in a card: an edit there, or a reply, is of the first report's note - in the copy its text is a new note
    var J = window.__J, k = K[3], I = window.Penumbra.journalInlineNotes, sent = [], host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:400px;top:10px;width:520px;background:#fff;z-index:99999'; document.body.appendChild(host);
    J.notes[k].push({ ID: 905, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: k, NOTE_TEXT: 'Mine as it was', CREATED_BY: 'harness', CREATED_AT: '2026-12-23 09:00:00', PARENT_ID: null });
    J.notes[k].push({ ID: 906, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: k, NOTE_TEXT: 'Between us', CREATED_BY: 'pat', CREATED_AT: '2026-12-23 09:01:00', PARENT_ID: null, IS_PRIVATE: 1 }); J.counts[k] = 4;
    var back = fake(/manage_journal\.php/, function (o) {
      var b = null; try { b = typeof o.data === 'string' ? JSON.parse(o.data) : null; } catch (e) { }
      if (b && (b.action === 'edit' || b.action === 'add')) { sent.push(b); return { json: { status: 'success', note_id: 990, mention_results: [] } }; }
      if (!/action=row_notes/.test(o.url)) return null;
      return /report_id=jrcopy/.test(o.url) ? { after: 300, json: { status: 'success', notes: {}, counts: {}, private_ready: true } } : { json: { status: 'success', notes: JSON.parse(JSON.stringify(J.notes)), counts: J.counts, private_ready: true } };
    });
    var P = function (c) { return host.querySelector(c); }, inp = function () { return P('.journal-rownote-input'); }, st = function () { var e = P('.journal-rownote-status'); return e ? e.textContent : ''; };
    var say = function (t) { if (!inp()) return; inp().innerHTML = t; $(inp()).trigger('input'); }, post = function () { var b = P('.journal-rownote-post'); if (b) clickEl(b); };
    var read = function () { return new Promise(function (r) { window.Penumbra.loadJournalRowNotes(r); }); };
    var draw = async function () { await read(); host.innerHTML = I.html(k, 'Notes'); I.adopt(host); };
    // (a) an edit; Save pressed before the copy's notes are in waits
    await draw(); clickEl(P('.journal-rownote-edit-btn')); await sleep(150); say('Mine, edited');
    window.Penumbra.journalSwitchReport('jrcopy'); post(); await sleep(60); var early = sent.length, w1 = st();
    await sleep(700); var w2 = st(), tx = inp() ? inp().textContent : null, bt = (P('.journal-rownote-post') || {}).textContent;
    post(); await sleep(400);
    rec('NC-copy-edit', early === 0 && /still reading the copy/.test(w1) && /Post adds your text here as a new note/.test(w2) && tx === 'Mine, edited' && bt === 'Post' && sent.length === 1 && sent[0].action === 'add' && sent[0].report_id === 'jrcopy' && !sent[0].parent_id && sent[0].note_text === 'Mine, edited',
        JSON.stringify([early, w1, w2, tx, bt, sent]));
    // (b) a reply in a private thread: its text stays, as private as it was
    window.Penumbra.journalSwitchReport('jrfix'); await sleep(200); sent = []; await draw();
    clickEl(P('.journal-rownote-reply-btn[data-reply-id="906"]')); await sleep(150); say('Only for you');
    window.Penumbra.journalSwitchReport('jrcopy'); await sleep(700);
    var pb = P('.journal-rownote-private'), tk = !!pb && pb.checked, w3 = st();
    post(); await sleep(400);
    rec('NC-copy-reply', tk && /as a new private note/.test(w3) && sent.length === 1 && sent[0].action === 'add' && !sent[0].parent_id && Number(sent[0].is_private || sent[0]['private'] || 0) === 1 && sent[0].note_text === 'Only for you', JSON.stringify([tk, w3, sent]));
    // (c) the same report under its other id: the edit is still the edit
    window.Penumbra.journalSwitchReport('jrfix'); await sleep(200); sent = []; await draw();
    clickEl(P('.journal-rownote-edit-btn')); await sleep(150); say('Edited there');
    window.Penumbra.journalSwitchReport('7'); await sleep(500); post(); await sleep(300);
    rec('NC-copy-sameid', sent.length === 1 && sent[0].action === 'edit' && String(sent[0].note_id) === '905' && sent[0].note_text === 'Edited there', JSON.stringify(sent));
    window.Penumbra.journalSwitchReport('jrfix'); back(); host.remove(); await sleep(200);
  };
  function has(a, i) { return a.indexOf(i) >= 0; }
  async function q9(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(180); return srt(flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }).map(rowIndexOf)); }
  S.text_plain = async function () {
    var F = window.Penumbra.fields, all = [], st = window._penumbraFieldState.nextstep || {};
    for (var i = 0; i < FX.length; i++) if (/call/i.test((st[keyOf(i)] || {}).v || '')) all.push(i);
    var a = await q9('call'), n = flatRows().length, neg = await q9('!= "Call the PI"');
    var exact = []; for (i = 0; i < FX.length; i++) if (((st[keyOf(i)] || {}).v || '') === 'Call the PI') exact.push(i);
    rec('N1-word', all.length > 0 && all.every(function (i) { return has(a, i); }), JSON.stringify({ want: all, got: a }));
    rec('N1-not', exact.length > 0 && exact.every(function (i) { return !has(neg, i); }) && neg.length === n - exact.length, JSON.stringify({ exact: exact, kept: neg.length, rows: n }));
    var g = await q9('call and Next step = "Call the PI"');
    rec('N1-and', JSON.stringify(g) === JSON.stringify(exact), JSON.stringify(g));
    var d = await q9('Done');
    var pk = window._penumbraFieldState.status || {}, dn = []; for (i = 0; i < FX.length; i++) if ((pk[keyOf(i)] || {}).v === 'o3') dn.push(i);
    rec('N1-pick-out', !dn.length || dn.some(function (i) { return !has(d, i); }), 'the word Done keeps ' + JSON.stringify(d) + ', Progress is Done on ' + JSON.stringify(dn));
    var th = xHead(); th.style.display = 'none';
    var h = await q9('call'); th.style.display = '';
    rec('N1-hidden', !all.some(function (i) { return has(h, i); }) , JSON.stringify(h));
    await q9('');
  };
  S.lookup_plain = async function () {
    var st = window._penumbraFieldState.reviewer || {}, all = [];
    var first = lLabel((st[Object.keys(st)[0]] || {}).v), w = (first.match(/[A-Za-z]{4,}/) || [''])[0];
    for (var i = 0; i < FX.length; i++) if (lLabel((st[keyOf(i)] || {}).v).toLowerCase().indexOf(w.toLowerCase()) >= 0) all.push(i);
    var a = await q9(w);
    rec('N1-lookup', all.length > 0 && JSON.stringify(a) === JSON.stringify(all), w + ' ' + JSON.stringify({ want: all, got: a }));
    var id = null; Object.keys(st).forEach(function (k) { var v = String(st[k].v), p = v.indexOf(US); if (p > 0 && !id) id = v.substring(0, p); });
    var b = id ? await q9(id) : [];
    rec('N1-lookup-id', !id || b.length === 0, 'the ID ' + (id ? 'kept ' + JSON.stringify(b) : 'none'));
    await q9('');
  };
  // every scenario of these files starts with the page's values in
  Object.keys(S).filter(function (k) { return NT_BEFORE.indexOf(k) < 0 && k !== 'textsetup_check'; }).forEach(function (k) {
    var run = S[k];
    S[k] = async function () { await loadedNow(); return run.apply(this, arguments); };
  });
