// rowsave, the page half: what each scenario does and checks (2026-12-23). page.py runs it, page_fixture.js holds the report.
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {} };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < (ms || 4000)) await sleep(15); return !!fn(); }
  function q(s, el) { return (el || document).querySelector(s); }
  function qa(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : null; }
  function vis(el) { return !!el && el.getClientRects().length > 0; }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function ck(name, val, info) { R.chk[name] = val === true; if (val !== true) R.info[name] = info === undefined ? String(val) : info; }
  function is(name, got, want) { ck(name, same(got, want), { got: got, want: want }); }
  var M = function () { return window.PenumbraRowSave; };
  var ov = function () { return q('#pnbPasteOverlay'); };
  var trs = function () { return qa('.pnb-rs-grid > tbody > tr'); };
  var cell = function (r, c) { return trs()[r] ? q('.pnb-rs-in[data-c="' + c + '"]', trs()[r]) : null; };
  var end = function (r) { return trs()[r] ? q('.pnb-rs-end', trs()[r]) : null; };
  var sayAt = function (r) { return end(r) ? txt(q('.pnb-rs-say', end(r))) : null; };
  var submit = function (r) { return end(r) ? q('.pnb-rs-send', end(r)) : null; };
  var status = function () { var s = q('#pnbPasteStatus'); return vis(s) ? txt(s) : ''; };
  var go = function () { return q('#pnbRsGo'); };
  var toast = function () { return txt(q('#action_overlay')) || ''; };
  var clearToast = function () { var t = q('#action_overlay'), s = t && t._pnbT; if (s) { s.cards.forEach(function (c) { c.el.remove(); }); s.cards = []; s.queue = []; } else if (t) t.textContent = ''; };
  // an element's text with the replies beside its links: those are in shadows, no part of the cell
  function said(el) { return el ? [txt(el)].concat(qa('.pnb-rs-reply', el).map(function (s) { return s.shadowRoot ? s.shadowRoot.textContent.trim() : '(in the text) ' + txt(s); })).join(' ').trim() : null; }
  var heard = function () { return txt(ov() ? q('.pnb-rs-live', ov()) : q('#pnbRsLive')) || ''; };   // what a screen reader is given
  function press(el, detail, x, y) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: detail, clientX: x, clientY: y })); }
  var iso = function (v) { return v.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, '$3-$1-$2'); };   // 01/15/1985, as a date cell shows it
  var col = function (c) { return trs().map(function (t, r) { var e = cell(r, c); return e.type === 'checkbox' ? e.checked : e.classList.contains('is-date') ? iso(e.value) : e.value; }); };
  var cancel = async function () { q('.modal-btn-secondary.pnb-paste-cancel').click(); await until(function () { return !ov(); }); await sleep(30); };
  var offline = function () { Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } }); };
  // a real hand: the browser gets the keys and the mouse, not the page
  async function cdp(list) { window.__CDP = JSON.stringify(list); if (!(await until(function () { return window.__CDP === null; }, 15000))) throw new Error('no answer to ' + list[0][0]); await sleep(40); }
  var OEM = { '/': [191, 'Slash'], '-': [189, 'Minus'], ' ': [32, 'Space'] }, VK = { Tab: 9, Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, ArrowRight: 39, v: 86 };
  async function keys(text) {
    var L = [];
    Array.from(text).forEach(function (c) {
      var o = OEM[c] || [c.toUpperCase().charCodeAt(0), (/\d/.test(c) ? 'Digit' : 'Key') + c.toUpperCase()], k = { key: c, code: o[1], windowsVirtualKeyCode: o[0] };
      L.push(['Input.dispatchKeyEvent', Object.assign({ type: 'keyDown', text: c }, k)], ['Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, k)]);
    });
    await cdp(L);
  }
  async function hit(k, mod, more) {   // mod: 1 Alt, 2 Ctrl, 8 Shift
    var p = { key: k, code: k === 'v' ? 'KeyV' : k, windowsVirtualKeyCode: VK[k], modifiers: mod || 0 };
    await cdp([['Input.dispatchKeyEvent', Object.assign({ type: k === 'Enter' ? 'keyDown' : 'rawKeyDown' }, p, k === 'Enter' ? { text: '\r' } : {}, more || {})], ['Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, p)]]);
  }
  function mid(el) { var b = el.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; }
  async function mouse(at, times) {   // at: an element, or {x, y}
    var p = at.nodeType ? mid(at) : at, L = [['Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y }]], i;
    for (i = 1; i <= (times || 1); i++) { ['mousePressed', 'mouseReleased'].forEach(function (t) { L.push(['Input.dispatchMouseEvent', { type: t, x: p.x, y: p.y, button: 'left', clickCount: i }]); }); }
    await cdp(L);
  }
  // in sight: inside the window and every box that scrolls it, under nothing else
  function sight(el) { var b = el && el.getClientRects()[0], e = b && document.elementFromPoint(b.left + Math.min(b.width / 2, 20), b.top + b.height / 2); return !!e && (el.contains(e) || e.contains(el)); }
  var names = function () { return qa('.pnb-rs-what label').map(txt); };
  function pickWay(label) { var l = qa('.pnb-rs-what label').filter(function (x) { return txt(x) === label; })[0]; q('input', l).click(); }
  function set(el, v) {
    el.focus();
    if (el.type === 'checkbox') { if (el.checked !== v) el.click(); return; }
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function key(el, k, more) { var e = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true, keyCode: { Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, Tab: 9 }[k] || 0 }, more || {})); el.dispatchEvent(e); return e; }
  function paste(el, text, table) { var dt = new DataTransfer(); dt.setData('text/plain', text); if (table) dt.setData('text/html', '<table><tr><td>cells</td></tr></table>'); var e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); if (!e.clipboardData || e.clipboardData.getData('text/plain') !== text) { Object.defineProperty(e, 'clipboardData', { value: dt }); } el.dispatchEvent(e); return e; }   // Firefox gives such an event an empty one
  function person(r, a) { a.forEach(function (v, c) { if (v !== undefined) set(cell(r, c), v); }); }
  var NEW = ['New', 'Person', 'Chemistry', '2026-12-01', true, 'Note'];
  var ROW = { LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: true, COMMENTS: 'Note' };
  var ok = function (m, more) { return { body: JSON.stringify(Object.assign({ status: 'success', message: m || 'Saved' }, more || {})) }; };
  var no = function (m, more, st) { return { status: st || 200, body: JSON.stringify(Object.assign({ status: 'error', message: m }, more || {})) }; };
  async function card() { if (!q('#sbDataSeg').classList.contains('sb-open')) q('#sbDataSeg').click(); await until(function () { return !!q('#sbDataPop .pnb-scratch-open'); }, 800); return q('#sbDataPop .pnb-scratch-open'); }
  async function open() { var b = await card(); if (!b) throw new Error('no Add rows button'); b.click(); if (!(await until(ov, 2000))) throw new Error('no dialog'); await sleep(90); }   // past the focus penumbra_a11y.js gives it
  async function sent(n) { await until(function () { return window.__calls.length >= n; }); await until(function () { return !q('.pnb-rs-grid tr.is-busy') && !q('[data-replace][aria-busy]'); }, 5000); await sleep(20); }
  async function boot() {
    if (SCN === 'statelink') { await until(function () { return Array.isArray(window._penumbraSaveScripts) && !!q('.CodeMirror') && /PENUMBRA_FORM_TEST/.test(q('.CodeMirror').CodeMirror.getValue()); }, 15000); await sleep(300); return; }   // held until its reader clicks Run
    if (SCN === 'blank') { await until(function () { return !!q('.CodeMirror') && !!M() && !!q('#saveScriptsConfig .pnb-rs-count'); }, 15000); await sleep(900); return; }
    if (/^unseal/.test(SCN)) { if (!(await until(function () { return !!q('#decryptPasswordInput'); }, 20000))) throw new Error('no password asked'); q('#decryptPasswordInput').value = 'pw-1'; q('#btnDecryptOk').click(); }
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 45000))) throw new Error('boot: never loaded');
    await until(function () { return qa('#resultsTable tbody tr').length > 0 || qa('.group-content tbody tr').length > 0; }, 8000);
    await sleep(350);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  var rowOf = function (id) { return qa('#resultsTable tbody tr').filter(function (t) { return qa('td', t).some(function (c) { return txt(c) === id; }); })[0]; };
  var linkIn = function (id) { return q('[data-replace]', rowOf(id)); };
  var acf = function (id) { var t = rowOf(id); return t ? said(t.cells[t.cells.length - 1]) : null; };
  var acfText = function (id) { var t = rowOf(id); return t ? txt(t.cells[t.cells.length - 1]) : null; };
  async function unseal(want) {
    var ids = function (l) { return (l || []).map(function (e) { return e.id; }); };
    is('page', ids(window._penumbraSaveScripts), want);
    q('#saveStateLightbox').style.display = 'block'; if (q('#enableReportPassword').checked) q('#enableReportPassword').click(); await sleep(60);
    q('#serverSaveIdInput').value = 'people'; q('#serverSaveOverwriteCheckbox').checked = true; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0; }, 9000); await sleep(300);
    var st = JSON.parse((window.__saves[0] || {}).state_data || '{}'); is('sent', [!!st.encrypted, ids((st.viewOptions || {}).saveScripts)], [false, want]);
  }
  async function shot(name, sel) {   // one at a time, each waited for: a busy computer takes its time over a picture
    var el = sel ? q(sel) : null, b = el ? el.getBoundingClientRect() : null;
    window.__SHOTCLIP = b ? { x: Math.max(0, b.left + scrollX - 14), y: Math.max(0, b.top + scrollY - 14), width: Math.min(1500, b.width + 28), height: b.height + 28 } : null;
    window.__SHOT = name;
    if (!(await until(function () { return window.__SHOT === null; }, 40000))) throw new Error('no picture ' + name);
  }

  // a few frames: with reduced motion everything has a tiny transition, and Firefox says the old colour until it has drawn
  async function drawn() { for (var i = 0; i < 4; i++) { void document.body.offsetWidth; await Promise.race([new Promise(function (r) { requestAnimationFrame(r); }), sleep(300)]); } await sleep(10); }
  // the look of the cells: each kind flat on the grid, the refused one ringed, with the focus in it or not
  async function look() {
    await open(); person(0, ['Adams', '', 'Biology', '2026-12-01']);
    window.__answer = function () { return no('First name is needed.', { column: 'FIRST_NAME' }); };
    submit(0).click(); await sent(1); await sleep(40); await drawn();
    var of = function (c) { var s = getComputedStyle(cell(0, c)); return [s.borderTopWidth, s.backgroundColor, s.boxShadow, s.height]; };
    is('alike', [0, 2, 3, 5].map(of), [of(0), of(0), of(0), of(0)]); is('flat', of(0), ['0px', 'rgba(0, 0, 0, 0)', 'none', '28px']);
    is('scheme', [document.body.classList.contains('is-dark'), getComputedStyle(cell(0, 3)).colorScheme], SCN === 'lookdark' ? [true, 'dark'] : [false, 'normal']);
    var ring = function (c) { var s = getComputedStyle(cell(0, c)); return [s.outlineStyle, s.outlineWidth, s.outlineColor]; };
    var red = document.createElement('i'); red.style.color = 'var(--accent-danger, #c62828)'; cell(0, 1).parentNode.appendChild(red); red = getComputedStyle(red).color;
    var tint = function (c) { var s = getComputedStyle(cell(0, c)).backgroundColor, m = /(?:\/|,[^,]+,[^,]+,)\s*([\d.]+)\s*\)$/.exec(s); return s === 'transparent' ? 0 : m ? +m[1] : 1; };   // how strong: 0 none, 1 solid
    ck('focusIn', document.activeElement === cell(0, 1) && ring(1)[0] === 'solid' && ring(1)[2] !== red, [ring(1), (document.activeElement || {}).className]); ck('tinted', tint(0) === 0 && tint(1) >= 0.08 && tint(1) <= 0.3, [tint(0), tint(1)]);
    cell(0, 5).focus(); await sleep(20); await drawn(); is('ringed', ring(1), ['solid', '2px', red]); ck('focusRing', ring(5)[0] === 'solid' && ring(5)[1] === '2px' && ring(5)[2] !== red, ring(5));
    q('#pnbRsAdd').click(); await sleep(20); var midY = function (el) { var b = el.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }, line = midY(cell(1, 0));
    ck('oneLine', [q('.pnb-rs-cal', trs()[1]), submit(1), q('.pnb-rs-del', end(1))].every(function (el) { return Math.abs(midY(el) - line) <= 2; }), [line, midY(q('.pnb-rs-cal', trs()[1])), midY(submit(1)), midY(q('.pnb-rs-del', end(1)))]);
  }
  // the settings, in the tab they live in; the links in the table: one that saved, one refused
  async function shotSet(name) {
    var o = ov(); if (o) { o.querySelector('#pnbPasteClose, .pnb-rs-close, .modal-btn-secondary').click(); await sleep(300); }
    var t = q('#action_overlay'); if (t) t.style.display = 'none';   // the rig has no journal to load marks from, and says so
    var p = q('#saveScriptsConfig'); for (var e = p; e && e !== document.body; e = e.parentElement) { if (getComputedStyle(e).display === 'none') e.style.display = 'block'; }
    if (!q('.pnb-rs-set').open) q('.pnb-rs-set > summary').click(); await sleep(30); if (!q('.pnb-rs-cols').open) q('.pnb-rs-cols > summary').click(); await sleep(50);
    p.scrollIntoView({ block: 'center' }); await sleep(80); await shot(name, '#saveScriptsConfig');
  }
  async function shotLink(name) {
    if (ov()) throw new Error('the dialog is still open');
    window.__answer = function (b) { return b.row.OCC_ID === '12' ? ok(window.__TODAY) : no('This was already marked. Reload the page to see it as it is now.'); };
    q('#zzVO').style.display = 'none';   // the rig's View Options stand right under the table
    var n = window.__calls.length; linkIn('Baker').click(); linkIn('Garc\u00eda').click(); await sent(n + 2); rowOf('Baker').scrollIntoView({ block: 'center' }); await sleep(80); await shot(name, '#resultsTable');
  }

  var T = {
    // refused, but whoever clicked has looked up the next person by then: the reason comes to them, with whose it is
    linkaway: async function () {
      window.__answer = function () { return Object.assign(no('This was already marked.'), { wait: 700 }); };
      linkIn('101').click(); await sent(1); await sleep(80); ck('here', /This was already marked\./.test(acf('101')) && !/SAVED|CLEAR/.test(toast()), [acf('101'), toast()]); clearToast();
      linkIn('102').click(); await sleep(60); window.Penumbra.findHost.runSearch('Biology'); await until(function () { return !vis(rowOf('102')); }, 4000); await sent(2); await sleep(80);
      is('said', toast(), 'NOT SAVED (102, Baker): This was already marked.\u00d7'); clearToast();
      window.__answer = function () { return Object.assign(ok('Received'), { wait: 700 }); }; window.Penumbra.findHost.runSearch(''); await until(function () { return vis(rowOf('102')); }, 4000);
      linkIn('102').click(); await sleep(60); window.Penumbra.findHost.runSearch('Biology'); await sent(3); await sleep(80); ck('savedQuiet', !/SAVED|CLEAR/.test(toast()) && window.__calls[2].body.row.ID === '102', toast());
    },
    // ...or has Add rows open already, in front of it
    linkbehind: async function () {
      window.__answer = function () { return Object.assign(no('This was already marked.'), { wait: 700 }); }; linkIn('102').click(); await open(); await sent(1); await sleep(80); ck('said', /NOT SAVED \(102, Baker\): This was already marked\./.test(toast()), toast());
      ck('onTop', ov() && sight(q('#action_overlay #undo_text')), txt(q('#action_overlay'))); await cancel();
    },
    // somebody on two lines that read exactly the same, both pressed: both get the answer
    linktwins: async function () {
      var all = window.__queryResponse.data, h = window.__HC_HIDES, two = function () { return qa('#resultsTable > tbody > tr').filter(function (r) { return /Baker/.test(r.textContent); }); }; window.__queryResponse = { data: all.concat([Object.assign({}, all[1])]) };
      window.jQuery('#executeQuery').trigger('click'); await until(function () { return window.__HC_HIDES > h && two().length === 2; }, 8000); await sleep(200);
      window.__answer = function () { return Object.assign(no('Not now.'), { wait: 400 }); }; two().forEach(function (r) { q('[data-replace]', r).click(); }); await sent(1); await sleep(60); is('no', [window.__calls.length, two().map(function (r) { return /Not now\./.test(said(r)) && !q('.is-busy', r); })], [1, [true, true]]);
      window.__answer = function () { return Object.assign(ok('Received'), { wait: 400 }); }; two().forEach(function (r) { q('[data-replace]', r).click(); }); await sent(2); await sleep(60); is('yes', [window.__calls.length, two().map(function (r) { return !q('[data-replace]', r) && /Received/.test(txt(r)); })], [2, [true, true]]);
    },
    // what a paste left out, and its Undo, are still there when the rows before it have landed
    pastebusy: async function () {
      window.__answer = function () { return Object.assign(ok(), { wait: 200 }); };
      await open(); paste(cell(0, 0), 'Adams\tRuth\nBaker\tTom', true); await sleep(20); go().click(); await sleep(40); q('#pnbRsAdd').click(); person(2, ['Evans', 'Lee']);
      paste(cell(2, 2), 'Entomology\r\nChemistry', true); await sleep(20); ck('first', /Left empty, because the column does not take it: UNIT_ID \(Entomology\)/.test(status()), status());
      await sent(2); await until(function () { return /rows saved/.test(status()); }); ck('stays', /^2 rows saved\. Pasted beside 1 row that was here, and in 1 new row\. Left empty, .*UNIT_ID \(Entomology\)\. Undo$/.test(status()), status());
      q('#pnbRsUndo').click(); await sleep(20); is('undone', [col(0), col(2)], [['Adams', 'Baker', 'Evans'], ['', '', '']]); q('#pnbRsAdd').click(); person(3, ['Ford', 'Max']); go().click(); await sent(4); await until(function () { return /saved/.test(status()); }); is('notAgain', status(), '2 rows saved.');
    },
    // by keyboard, one person after another: the run after a save draws the link anew, and the focus is on it again
    backfocus: async function () {
      var link = function () { var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', 'New person'); a.textContent = '+ Add a person'; q('#reportSnippetOutput').appendChild(a); vis(q('#reportSnippetOutput')) || (q('#reportSnippetOutput').style.display = 'block'); return a; };
      var a = link(); a.focus(); await hit('Enter'); await until(ov, 3000); await sleep(40); person(0, NEW); submit(0).click(); await sent(1); var runs = window.__runs.length; q('#pnbRsGo').click(); await until(function () { return !ov(); });
      a.remove(); await sleep(50); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); var b = link(); await until(function () { return document.activeElement === b; }, 3000); ck('onLink', document.activeElement === b, document.activeElement && document.activeElement.outerHTML.slice(0, 90));
      // somebody who has gone on meanwhile is left alone
      await hit('Enter'); await until(ov, 3000); await sleep(40); person(0, ['Two', 'T']); submit(0).click(); await sent(2); var hides = window.__HC_HIDES, n = document.createElement('input'); document.body.appendChild(n); q('#pnbRsGo').click(); await until(function () { return !ov(); }); n.focus(); b.remove();
      await until(function () { return window.__HC_HIDES > hides; }, 8000); await sleep(60); ck('linkThere', document.contains(link())); await sleep(700); ck('leftAlone', document.activeElement === n, [document.activeElement.outerHTML.slice(0, 90), window.__runs.length - runs, toast()]); n.remove();
    },
    // a low window: of a refused row its first lines come in sight, not only its button
    lowwindow: async function () {
      await cdp([['Emulation.setDeviceMetricsOverride', { width: 1100, height: 520, deviceScaleFactor: 1, mobile: false }]]); await sleep(250); await open(); var rows = []; for (var i = 0; i < 12; i++) rows.push('Last' + i + '\tF'); paste(cell(0, 0), rows.join('\r\n'), true); await sleep(40);
      window.__answer = function (b, n) { return n === 8 ? no('Someone with this name is already in the database (Last8 F), without a birth date or a personnel ID to compare. If this is another person, add them in the old form.') : ok(); };
      go().click(); await sent(12); await until(function () { return /rows saved/.test(status()); }); await sleep(60); var no8 = q('.pnb-grid-n', trs()[8]); ck('wholeRow', sight(no8) && document.activeElement === submit(8), [no8.getBoundingClientRect().toJSON(), document.activeElement.outerHTML.slice(0, 80)]);
      await cdp([['Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false }]]);
    },
    // a try again that is stopped on the page (the lookup fails, the sign-in has expired) says nothing about the first try
    lookupunclear: async function () {
      offline(); await open(); pickWay('Visit <b>'); await sleep(30); set(cell(0, 0), 'V'); set(cell(0, 2), 'Dr. Who'); window.__answer = function () { return { drop: true }; };
      submit(0).click(); await sent(1); window.__lookAnswer = function () { return { fail: 500, json: { error: 'The search is not answering.' } }; };
      submit(0).click(); await until(function () { return /looked up/.test(sayAt(0) || ''); }); is('fails', [sayAt(0), window.__calls.length, cell(0, 0).disabled], ['UNIT_ID could not be looked up: The search is not answering. It is still not clear whether the first try was saved. The row stays as you sent it.', 1, true]);
      window.__lookAnswer = null; window.__answer = function () { return ok(); }; submit(0).click(); await sent(2); ck('then', sayAt(0) === 'Saved' && window.__calls[1].body.token === window.__calls[0].body.token, sayAt(0));
    },
    // ---- the second look (2026-12-24)
    // a date typed the way it stands on the paper form, by real keys: the browser's own date box makes November 5 of 1/15/1985
    dates: async function () {
      var typed = async function (s) { cell(0, 3).focus(); cell(0, 3).select(); await keys(s); cell(0, 5).focus(); await sleep(20); return cell(0, 3).value + (cell(0, 3).getAttribute('aria-invalid') ? ' !' : ''); };
      await open(); person(0, ['P', 'Q']); var yes = ['1/15/1985', '01/05/2026', '1/5/2026', '01151985', '1985-1-15', '15-Jan-1985', '1/05/1985', '01/5/1985', '01-05-1985', '01-15-1985', '10-05-1985', '1-5-1985'], no_ = ['15/01/1985', '1/15', '1/15/85', '2/30/2026', '1/15/1885', '1 Dec 55', '05-JAN-70', '01/50/1985', 'soon'], got = [];
      for (var i = 0; i < yes.length; i++) got.push(await typed(yes[i])); is('typed', got, ['01/15/1985', '01/05/2026', '01/05/2026', '01/15/1985', '01/15/1985', '01/15/1985', '01/05/1985', '01/05/1985', '01/05/1985', '01/15/1985', '10/05/1985', '01/05/1985']);
      is('ringGoes', [await typed('1/15/85'), await typed('1/15/1985')], ['1/15/85 !', '01/15/1985']);   // corrected, before any Submit
      var d = new Date(), us = function (x) { return ('0' + (x.getMonth() + 1)).slice(-2) + '/' + ('0' + x.getDate()).slice(-2) + '/' + x.getFullYear(); }, today = us(d); var yest = us(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)); d.setDate(d.getDate() - 14); is('words', [await typed('today'), await typed('TODAY-14'), await typed('1 day ago')], [today, us(d), yest]);
      var H = window.Penumbra.journalHost, own = H.resolveDate; H.resolveDate = function (s) { return s === '1 June 55' ? '2055-06-01' : own.call(H, s); }; is('longMonth', await typed('1 June 55'), '1 June 55 !'); H.resolveDate = own;   // as if the journal's reader took that form one day
      got = []; for (i = 0; i < no_.length; i++) got.push(await typed(no_[i])); is('none', got, no_.map(function (x) { return x + ' !'; }));
      submit(0).click(); await until(function () { return !!sayAt(0); }); is('why', [sayAt(0), window.__calls.length], ['START_DATE: \u201csoon\u201d is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027.', 0]);
      cell(0, 3).focus(); cell(0, 3).select(); await keys('1/15/1985'); is('mended', [sayAt(0), cell(0, 3).getAttribute('aria-invalid')], [null, null]); await hit('Enter'); is('enter', [trs().length, document.activeElement === cell(1, 3), cell(0, 3).value], [2, true, '01/15/1985']);
      submit(0).click(); await sent(1); is('sent', window.__calls[0].body.row.START_DATE, '1985-01-15');
    },
    // the small calendar in the cell is the browser's own
    calendar: async function () {
      var asked = [], box; HTMLInputElement.prototype.showPicker = function () { box = this; asked.push([this.type, this.value, this.min, this.max, this.getBoundingClientRect().height > 0]); };
      var pick = async function (v) { box.value = v; box.dispatchEvent(new Event('input', { bubbles: true })); await sleep(20); return [cell(0, 3).value, txt(go())]; };
      await open(); person(0, [undefined, undefined, undefined, '1/15/1985']); cell(0, 0).focus(); var b = q('.pnb-rs-cal', trs()[0]);
      await mouse(b); is('opens', asked, [['date', '1985-01-15', '1900-01-01', '2100-12-31', true]]); ck('focus', document.activeElement === cell(0, 3), document.activeElement.outerHTML.slice(0, 80));
      is('takes', await pick('2026-03-02'), ['03/02/2026', 'Submit the row']); await hit('ArrowDown', 1); is('byKey', [asked.length, asked[1] && asked[1][1], qa('.pnb-day-under').length], [2, '2026-03-02', 1]);
      is('cleared', (await pick(''))[0], ''); await pick('2026-03-02'); submit(0).click(); await sent(1); await drawn(); is('locked', [getComputedStyle(b.isConnected ? b : q('.pnb-rs-cal', trs()[0])).visibility, window.__calls[0].body.row.START_DATE], ['hidden', '2026-03-02']);
    },
    // a password manager puts its icon into the grid. LastPass (seen on the live page): after the field, or after the box around it when that
    // is positioned and as wide as the field, and so on outwards; others put theirs right after the field. No value may leave its heading.
    manager: async function () {
      var icon = function (tag) { var d = document.createElement(tag); d.style.cssText = 'position: relative !important; height: 0px !important; width: 0px !important; display: initial !important; float: left !important;'; return d; };
      var out = function (el) { for (var p = el.parentNode; getComputedStyle(p).position !== 'static' && Math.abs(p.getBoundingClientRect().width - el.getBoundingClientRect().width) < 4; p = el.parentNode) { el = p; } return el; };
      var off = function (r) { var c = [].filter.call(trs()[r].children, function (x) { return /^T[DH]$/.test(x.tagName); }); return qa('.pnb-rs-grid thead th').map(function (h, i) { return Math.round(c[i].getBoundingClientRect().left - h.getBoundingClientRect().left); }); };
      await open(); person(0, ['Moore', 'Ann', undefined, '1/15/1985']); q('#pnbRsAdd').click(); await sleep(20); person(1, ['Nolan', 'Bea', undefined, '2/3/1990']); var none = off(0).map(function () { return 0; });
      is('keptOut', qa('.pnb-rs-grid input[type="text"]').filter(function (i) { return !(i.hasAttribute('data-1p-ignore') && i.getAttribute('data-lpignore') === 'true' && i.getAttribute('data-bwignore') === 'true' && i.getAttribute('data-form-type') === 'other' && i.getAttribute('autocomplete') === 'off'); }).length, 0);
      qa('.pnb-grid-in', trs()[0]).forEach(function (el) { out(el).after(icon('div')); }); await sleep(30); is('underItsHeading', [off(0), off(1)], [none, none]);
      var asked = 0; HTMLInputElement.prototype.showPicker = function () { asked++; }; qa('.pnb-grid-in', trs()[1]).forEach(function (el) { el.after(icon('keeper-lock')); }); await mouse(q('.pnb-rs-cal', trs()[1]));
      is('calendarFinds', [asked, document.activeElement === cell(1, 3)], [1, true]); is('besideToo', off(1), none);
      submit(1).click(); await sent(1); await drawn(); var b = q('.pnb-rs-cal', trs()[1]); is('lockedHides', [window.__calls[0].body.row.LAST_NAME, window.__calls[0].body.row.START_DATE, b ? getComputedStyle(b).visibility : 'none'], ['Nolan', '1990-02-03', 'hidden']);
    },
    // birth dates as Excel shows them, with two digits for the year: asked for, not guessed; a word is no date to complete
    twodigit: async function () {
      await open(); paste(cell(0, 0), 'Adams\tRuth\tBiology\t3/4/55\r\nBaker\tTom\tBiology\tn/a\r\nDiaz\tAna\tBiology\t11/30/48\r\nEvans\tEd\tBiology\t1 Dec 55', true); await sleep(40);
      is('stays', trs().map(function (x, r) { return cell(r, 3).value; }), ['3/4/55', '', '11/30/48', '1 Dec 55']); ck('said', /Left empty, because the column does not take it: START_DATE \(n\/a\)\. To complete, as month\/day\/year with four digits for the year: START_DATE \(3\/4\/55, 11\/30\/48, 1 Dec 55\)\./.test(status()), status());
      ck('ringed', cell(0, 3).getAttribute('aria-invalid') === 'true' && !cell(1, 3).getAttribute('aria-invalid')); go().click(); await sent(1); await sleep(40); is('onlyWhole', [window.__calls.map(function (c) { return c.body.row.LAST_NAME; }), sayAt(0)], [['Baker'], 'START_DATE: type the year in full, with four digits.']);
      paste(cell(0, 3), '3/4/1955'); await sleep(30); is('oneDay', cell(0, 3).value, '03/04/1955');
    },
    // half a date in one row, a paste in another; and the dialog closed over it
    halfkept: async function () {
      await open(); person(0, ['Moore', 'Ann']); cell(0, 3).focus(); await keys('12'); q('#pnbRsAdd').click(); await sleep(20);
      paste(cell(1, 0), 'Nolan\tBea\r\nOdell\tCy', true); await sleep(40); submit(0).click(); await until(function () { return !!sayAt(0); }); is('paste', [cell(0, 3).value, window.__calls.length, /START_DATE/.test(sayAt(0))], ['12', 0, true]);
      key(cell(0, 0), 'Escape'); await until(function () { return !ov(); }); await sleep(60); await open(); is('reopened', [cell(0, 0).value, cell(0, 3).value], ['Moore', '12']);
    },
    // one press on each of three people's links, always at the same spot of the window: with the wheel, or a key, between them
    steady: async function () {
      var tap = function (id, n) { ['mousedown', 'mouseup'].forEach(function (k) { linkIn(id).dispatchEvent(new MouseEvent(k, { bubbles: true, detail: n, clientX: 300, clientY: 300 })); }); press(linkIn(id), n, 300, 300); };
      var ids = function () { return window.__calls.map(function (c) { return c.body.row.ID; }); };
      tap('101', 1); await sent(1); document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 30 })); tap('102', 2); await sent(2); is('wheel', ids(), ['101', '102']); key(document.body, 'ArrowRight'); tap('103', 1); var t0 = Date.now(); await sent(3); is('key', ids(), ['101', '102', '103']);
      await sleep(100); tap('106', 1); await sleep(500); tap('106', 1); ck('swallowed', window.__calls.length === 3 || Date.now() - t0 > 1150, [ids(), Date.now() - t0]); await sleep(Math.max(0, 1300 - (Date.now() - t0))); if (ids().indexOf('106') === -1) tap('106', 1); await sent(4); is('notLonger', ids()[3], '106');
    },
    // the next person in a card's own window, by the arrow key: penumbra_cards.js takes those keys at the window (capture) and stops them there
    cardkeys: async function () {
      var stop = function (e) { if (/^Arrow/.test(e.key)) { e.preventDefault(); e.stopPropagation(); } }; window.addEventListener('keydown', stop, true);
      var tap = function (id) { ['mousedown', 'mouseup'].forEach(function (k) { linkIn(id).dispatchEvent(new MouseEvent(k, { bubbles: true, detail: 1, clientX: 300, clientY: 300 })); }); press(linkIn(id), 1, 300, 300); };
      tap('101'); await sent(1); await sleep(60); key(document.body, 'ArrowRight'); await sleep(40); tap('102'); await sleep(300); window.removeEventListener('keydown', stop, true);
      is('bothSent', window.__calls.map(function (c) { return c.body.row.ID; }), ['101', '102']);
    },
    // Tab held down, in a form wider than the window: the cell it ends on is not left under the pinned end of the line. Firefox scrolls once more by
    // itself after the focus: "again" does to any browser what that does
    quicktabs: async function () {
      await open(); var box = q('.pnb-rs-scroll'), L = [], i; box.style.width = '430px';
      var free = function (c) { var r = cell(0, c).getBoundingClientRect(), e = q('.pnb-rs-grid thead .pnb-rs-end').getBoundingClientRect(), x = box.getBoundingClientRect().left + box.clientLeft; return document.activeElement === cell(0, c) && r.right <= e.left + 1 && r.left >= x - 1; };
      cell(0, 0).focus(); await sleep(350); for (i = 0; i < 5; i++) { ['rawKeyDown', 'keyUp'].forEach(function (k) { L.push(['Input.dispatchKeyEvent', { type: k, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }]); }); }
      await cdp(L); await sleep(450); ck('last', free(5), [box.scrollLeft, document.activeElement.outerHTML.slice(0, 90)]);
      cell(0, 0).focus(); await sleep(350); cell(0, 5).focus(); await sleep(20); box.scrollLeft -= 100; await sleep(450); ck('again', free(5), box.scrollLeft);
      cell(0, 0).focus(); await sleep(/Firefox/.test(navigator.userAgent) ? 320 : 20); box.scrollLeft = 60; cell(0, 1).dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await sleep(350); ck('notUnderAPress', Math.abs(box.scrollLeft - 60) < 2, box.scrollLeft); cell(0, 1).dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      cell(0, 5).focus(); await sleep(20); cell(0, 0).focus(); await sleep(/Firefox/.test(navigator.userAgent) ? 320 : 20); box.scrollLeft = 60; box.dispatchEvent(new WheelEvent('wheel', { deltaX: 60, bubbles: true })); await sleep(350); ck('norAWheel', Math.abs(box.scrollLeft - 60) < 2, box.scrollLeft);
    },
    // a phone: a finger instead of a mouse
    touch: async function () {
      await cdp([['Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }], ['Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }]]); await sleep(300);
      var tap = async function (el, times) {
        el.scrollIntoView({ block: 'center', inline: 'center' }); await sleep(80); var p = mid(el), L = [], i;
        for (i = 0; i < (times || 1); i++) { L.push(['Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }], ['Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }]); }
        await cdp(L); await sleep(120);
      };
      var ids = function () { return window.__calls.map(function (c) { return c.body.action === 'link' ? c.body.row.ID : c.body.row.LAST_NAME; }); };
      await tap(linkIn('101'), 2); await sent(1); await sleep(300); is('linkOnce', ids(), ['101']);
      var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', 'New person'); a.textContent = '+ Add a person'; a.style.cssText = 'position:fixed;left:20px;top:200px;z-index:99;background:#fff'; document.body.appendChild(a);
      var presses = []; addEventListener('pointerdown', function (e) { presses.push(performance.now()); }, true);
      for (var go = 0; go < 4; go++) {   // two taps far apart (a slow computer) are no double tap: the second one is beside the open box, and closes it
        presses.length = 0; await tap(a, 2); await until(ov, 2000); await sleep(300);
        if (presses.length === 2 && presses[1] - presses[0] < 400) { break; }
        if (ov()) { q('.pnb-paste-cancel', ov()).click(); await sleep(200); }
      }
      if (!ov()) { await tap(a); await until(ov, 4000); await sleep(300); }   // no double tap to be had here: one has to do
      ck('opens', !!ov() && ov().classList.contains('is-rs'), [go, presses.length, Math.round(presses[1] - presses[0])]); if (!ov()) { return; }
      await tap(cell(0, 0)); ck('cell', document.activeElement === cell(0, 0), document.activeElement.outerHTML.slice(0, 120)); await keys('moore');
      var asked = [], own = HTMLInputElement.prototype.showPicker; HTMLInputElement.prototype.showPicker = function () { asked.push([this.type, navigator.userActivation.isActive]); };
      await tap(q('.pnb-rs-cal', trs()[0])); is('calendar', asked, [['date', true]]); HTMLInputElement.prototype.showPicker = own; await keys('1/15/1985');
      await tap(submit(0)); await sent(2); is('sent', [ids()[1], window.__calls[1].body.row.START_DATE], ['moore', '1985-01-15']); is('saved', sayAt(0), 'Saved'); ck('endInSight', sight(q('.pnb-rs-say', end(0))));
      await cdp([['Emulation.setTouchEmulationEnabled', { enabled: false }]]);
    },
    // a snapshot opened while the row is on its way: the report under it does not have the new record, and is told to run
    snapaway: async function () {
      window.__answer = function () { var a = ok(); a.wait = 500; return a; }; await open(); person(0, ['Moore', 'Ann']); submit(0).click(); await sleep(40); key(cell(0, 0) || document.body, 'Escape'); await until(function () { return !ov(); }, 2000);
      window.__T_SET('snap', true); var n = window.__runs.length; clearToast(); await until(function () { return /SAVED/.test(toast()); }, 3000); await sleep(300);
      ck('says', /Once you are back on the report, run it to see what was saved/.test(toast()), toast()); is('noRun', window.__runs.length, n); window.__T_SET('snap', false);
    },
    // "+ Add a person" double-clicked, by a real mouse; a click beside the dialog closes it as ever
    dblopen: async function () {
      var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', 'New person'); a.textContent = '+ Add a person'; a.style.cssText = 'position:fixed;left:20px;top:200px;z-index:99'; document.body.appendChild(a);
      await mouse(a, 2); await sleep(200); ck('open', !!ov() && ov().classList.contains('is-rs')); await mouse({ x: 6, y: 450 }); await sleep(80); ck('thenCloses', !ov());
    },
    // rows pasted on the page, a look at the script's choice, and back to the view: added there, nothing is left behind
    lookback: async function () {
      paste(document.body, 'LAST_NAME\tFIRST_NAME\r\nAda\tL\r\nAlan\tT\r\n', true); await until(ov, 3000); await sleep(60);
      pickWay('New person'); await sleep(30); is('there', col(0), ['Ada', 'Alan']); pickWay('Rows for this view, or an import'); await sleep(40); pickWay('New person'); await sleep(30); is('twice', col(0), ['Ada', 'Alan']); pickWay('Rows for this view, or an import'); await sleep(60); clearToast();
      q('#pnbPasteGo').click(); await until(function () { return qa('#resultsTable tr.pnb-scratch-row').length === 2; }, 8000); await sleep(300); ck('noAlarm', !/NOT SAVED/.test(toast()), toast());
      await open(); is('notOffered', [ov().classList.contains('is-rs') ? col(0) : [''], ov().classList.contains('is-rs') ? txt(go()) : 'Submit the row'], [[''], 'Submit the row']);
    },
    // names pasted; then the units with their heading, the cursor still where the names went in. A table of other people is new rows
    headother: async function () {
      await open(); paste(cell(0, 0), 'Adams\r\nBaker\r\nDiaz', true); await sleep(40); is('said', status(), '3 rows pasted. Undo');
      paste(document.activeElement, 'UNIT_ID\r\nBiology\r\nChemistry\r\nBiology\r\nBiology', true); await sleep(40); is('units', [col(0), col(2)], [['Adams', 'Baker', 'Diaz', ''], ['Biology', 'Chemistry', 'Biology', 'Biology']]); is('beside', status(), 'Pasted beside 3 rows that were here, and in 1 new row. Undo');
      set(cell(0, 1), 'Ruth'); paste(cell(0, 0), 'LAST_NAME\tUNIT_ID\r\nEvans\tBiology', true); await sleep(40); is('others', col(0), ['Adams', 'Baker', 'Diaz', '', 'Evans']);
    },
    // rows that are only here, the dialog closed: leaving the page asks first
    keptleave: async function () {
      var asks = function () { var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
      await open(); person(0, NEW); key(cell(0, 0), 'Escape'); await until(function () { return !ov(); }); await sleep(60); ck('asks', /kept in Add rows until you leave this page/.test(toast()) && asks(), toast());
      await open(); submit(0).click(); await sent(1); q('#pnbRsGo').click(); await until(function () { return !ov(); }); await sleep(60); ck('notThen', !asks());
    },
    // two lines out of an e-mail into the comment of a row that is not begun
    twolines: async function () {
      await open(); cell(0, 5).focus(); paste(cell(0, 5), 'Needs a respirator fit test.\r\nCall first.'); await sleep(40); is('oneCell', [trs().length, cell(0, 5).value], [1, 'Needs a respirator fit test. Call first.']);
    },
    // the next rows are pasted once the first are saved: the focus is on "Done", the event goes to the page. And on a pick list
    pastedone: async function () {
      await open(); person(0, NEW); go().click(); await sent(1); await sleep(40); ck('there', document.activeElement === go(), document.activeElement.id);
      paste(document.body, 'Nolan\tBea\r\nOdell\tCy', true); await sleep(80); is('newRows', [col(0), document.activeElement === cell(1, 0), txt(go())], [['New', 'Nolan', 'Odell'], true, 'Submit 2 rows']);
      cell(1, 2).focus(); paste(document.body, 'Chemistry'); await sleep(40); is('pick', [cell(1, 2).value, document.activeElement === cell(1, 2)], ['Chemistry', true]);
    },
    // rows typed for this view, the dialog closed by accident and opened again: they are what it opens with
    ownkept: async function () {
      await open(); pickWay('Rows for this view, or an import'); await sleep(30); set(qa('#pnbRowsGrid .pnb-grid-in')[1], 'Only here'); await sleep(250); key(qa('#pnbRowsGrid .pnb-grid-in')[1], 'Escape'); await until(function () { return !ov(); }); await sleep(60);
      await open(); ck('seen', vis(q('#pnbRowsGrid')) && qa('#pnbRowsGrid .pnb-grid-in')[1].value === 'Only here' && /typed earlier are back/.test(status()), status()); await cancel();
      window._pnbRowSaveHost.open('s1'); await until(ov); await sleep(60); ck('said', ov().classList.contains('is-rs') && status() === 'Rows you typed earlier are also under Rows for this view.', status());
    },
    // Undo: for a row taken off, for a paste; not for what came since
    undos: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC', true); await sleep(20); q('.pnb-rs-del', end(1)).click(); await sleep(20); is('gone', [col(0), status()], [['One', 'Three'], 'Row 2 was removed. Undo']);
      q('#pnbRsUndo').click(); await sleep(20); is('back', [col(0), col(1), status()], [['One', 'Two', 'Three'], ['A', 'B', 'C'], 'Undone.']); q('#pnbRsAdd').click(); q('.pnb-rs-del', end(3)).click(); await sleep(20); ck('emptyQuiet', trs().length === 3 && !q('#pnbRsUndo'), status());
      window.__answer = function () { return Object.assign(no('Choose the unit.', { column: 'UNIT_ID' }), { wait: 400 }); };
      submit(0).click(); await sleep(40); paste(cell(2, 0), 'Odell\tCy\r\nPark\tDee', true); await sleep(20); ck('offered', !!q('#pnbRsUndo'), status()); await sent(1); await until(function () { return !!sayAt(0); }); ck('stillOffered', !!q('#pnbRsUndo'), status()); if (q('#pnbRsUndo')) q('#pnbRsUndo').click();
      await sleep(40); is('reasonStays', [sayAt(0), sayAt(1), col(0)], ['Choose the unit.', null, ['One', 'Two', 'Three']]);
      submit(0).click(); await sleep(40); key(cell(1, 0), 'Escape'); await until(function () { return !ov(); }); await sleep(40); await open(); paste(cell(trs().length - 1, 0), 'Quinn\tEd\r\nReed\tFay', true); await until(function () { return col(0).indexOf('One') !== -1; }, 4000); await sleep(40);
      if (q('#pnbRsUndo')) q('#pnbRsUndo').click(); await sleep(40); ck('rowStays', col(0).indexOf('One') !== -1, col(0));
    },
    // the connection goes after the first of two rows, and the dialog is closed: the report cannot run now, its table stays
    offclose: async function () {
      offline(); window.__answer = function (b, n) { return n === 0 ? ok() : { drop: true }; };
      await open(); person(0, NEW); q('#pnbRsAdd').click(); person(1, ['Nolan', 'Bea']); go().click(); await sent(2); var runs = window.__runs.length;
      await cancel(); await sleep(500); is('noRunNow', window.__runs.length, runs); ck('said', /SAVED: 1 row\. 1 row may have been saved\..* Run the report once you are online again, to see what was saved\.\u00d7$/.test(toast()), toast());
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return true; } }); await open(); await cancel(); await until(function () { return window.__runs.length > runs; }); is('later', window.__runs.length, runs + 1);
    },
    // an administrator puts another file behind the choice while a row waits: nothing shows that row any more, so nothing promises it
    orphan: async function () {
      await open(); person(0, NEW); await cancel(); window._penumbraSaveScripts[0].script = 'occ_person.php'; M().draw(); await open(); is('notThere', col(0), ['']); clearToast(); await cancel(); await sleep(60); ck('noEmptyPromise', !/kept in Add rows/.test(toast()), toast());
    },
    // a narrow window: a row is a small form, with its button and the answer in sight
    narrow: async function () {
      await cdp([['Emulation.setDeviceMetricsOverride', { width: 600, height: 800, deviceScaleFactor: 1, mobile: false }]]); await sleep(250); await open(); person(0, ['Moore', 'Ann']);
      var box = q('.pnb-rs-scroll'), named = function (c) { return getComputedStyle(cell(0, c).parentNode, '::before').content.replace(/\u200b/g, ''); }; is('names', [0, 2, 4].map(named), ['"LAST_NAME"', '"UNIT_ID"', '"ANIMAL_CONTACT"']); ck('notSideways', box.scrollWidth <= box.clientWidth + 1, [box.scrollWidth, box.clientWidth]);
      ck('button', sight(submit(0)), end(0).getBoundingClientRect().toJSON()); window.__answer = function () { return no('Choose the unit.', { column: 'UNIT_ID' }); }; go().click(); await sent(1); await sleep(60);
      await until(function () { return sight(q('.pnb-rs-say', end(0))); }, 1500); ck('reason', sight(q('.pnb-rs-say', end(0))) && document.activeElement === cell(0, 2), [end(0).getBoundingClientRect().toJSON(), sight(q('.pnb-rs-say', end(0))), document.activeElement.outerHTML.slice(0, 90), box.scrollTop]); is('foot', status(), 'Choose the unit.'); window.__answer = function () { return ok(); }; set(cell(0, 2), 'Biology'); go().click(); await sent(2); await sleep(60); ck('saved', sight(q('.pnb-rs-say.is-ok', end(0))) && status() === 'Saved', status());
      await cdp([['Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false }]]); await sleep(250); set(cell(0, 0), 'x'); q('#pnbRsAdd').click(); person(1, ['Two', 'B']); submit(1).click(); await sent(3); await sleep(40); ck('wideQuiet', status() === '', status());
      for (var w of [390, 600]) {
        await cdp([['Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false }]]); await sleep(250);
        var g = q('.pnb-rs-grid').getBoundingClientRect().width, tr = trs()[trs().length - 1], cal = q('.pnb-rs-cal', tr), cr = cal.getBoundingClientRect(), ir = cal.previousElementSibling.getBoundingClientRect();
        ck('fullWidth' + w, qa('th, td', tr).every(function (x) { return x.getBoundingClientRect().width > g - 4; }), [g, qa('th, td', tr).map(function (x) { return Math.round(x.getBoundingClientRect().width); })]);
        ck('calBeside' + w, Math.abs(cr.top + cr.height / 2 - ir.top - ir.height / 2) <= 2, [cr.top, cr.height, ir.top, ir.height]);
      }
    },
    // an editor cannot set a script up: who can is said to them, and that their copy has none
    editorsays: async function () {
      var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', 'Nope'); a.textContent = 'Add'; q('#reportSnippetOutput').appendChild(a); clearToast(); a.click(); await sleep(40); ck('link', /called \u201cNope\u201d on this report\. Tell an administrator\./.test(toast()), toast());
      window.__answer = function () { return { status: 404, body: 'gone' }; }; linkIn('101').click(); await sent(1); is('missing', acf('101'), 'Mark received Not saved: test_received.php is missing on the server. Tell an administrator.'); clearToast();
      window.__SAVE_ANSWER = function (b) { return { ok: true, json: { success: true, new_id: b.short_id, numeric_id: 8, is_new: true, updated_at: '2026-10-09 11:00:00.000000' } }; };
      q('#serverSaveIdInput').value = 'mycopy'; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0; }, 6000); await sleep(400); ck('copy', /Its save scripts were not copied: only an administrator can add them\./.test(toast()), toast()); clearToast();
      q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 1; }, 6000); await sleep(400); ck('once', /saved\./.test(toast()) && !/save scripts/.test(toast()), toast());
    },
    readerasks: async function () {
      var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', 'Nope'); a.textContent = 'Add'; q('#reportSnippetOutput').appendChild(a); clearToast(); a.click(); await sleep(40); ck('owner', /on this report\. Tell the report\u2019s owner\./.test(toast()), toast());
    },
    // the dialog as an editor who may import gets it: the script first, its columns each with its own way in, the old ways one click away
    open: async function () {
      await open();
      is('choices', names(), ['New person', 'Rows for this view, or an import']);
      ck('scriptFirst', q('.pnb-rs-what input').checked && ov().classList.contains('is-rs'));
      is('heads', qa('.pnb-rs-grid thead th').map(txt), ['Row', 'LAST_NAME', 'FIRST_NAME', 'UNIT_ID', 'START_DATE', 'ANIMAL_CONTACT', 'COMMENTS', 'Submit']);
      is('kinds', [0, 1, 2, 3, 4, 5].map(function (c) { var e = cell(0, c); return e.tagName === 'SELECT' ? 'select' : e.type; }), ['text', 'text', 'select', 'text', 'checkbox', 'text']);
      is('pickList', qa('option', cell(0, 2)).map(function (o) { return o.value; }), ['', 'Biology', 'Chemistry']);
      is('labels', cell(0, 3).getAttribute('aria-label'), 'START_DATE, row 1');
      ck('goOff', go().disabled && txt(go()) === 'Submit the row', txt(go()));
      ck('oldHidden', !vis(q('.pnb-rs-old')) && !vis(q('#pnbPasteGo')) && vis(go()));
      ck('focus', document.activeElement === cell(0, 0));
      submit(0).click(); await sleep(30);
      ck('emptyNotSent', window.__calls.length === 0 && /empty/.test(status()), status());
      pickWay('Rows for this view, or an import'); await sleep(30);
      ck('oldBack', !ov().classList.contains('is-rs') && vis(q('.pnb-rs-old')) && vis(q('#pnbPasteGo')) && !vis(go()) && !vis(q('.pnb-rs-new')));
      ck('oldFocus', document.activeElement && !!document.activeElement.closest('.pnb-rs-old'), document.activeElement && document.activeElement.outerHTML.slice(0, 80));
    },
    // the ways the dialog had still work beside a script: rows typed for this view are added to it, nothing is sent
    oldway: async function () {
      await open(); pickWay('Rows for this view, or an import'); await sleep(30);
      var g = qa('#pnbRowsGrid .pnb-grid-in');
      set(g[1], 'Only here'); await sleep(350);
      ck('goOn', !q('#pnbPasteGo').disabled, txt(q('#pnbScratchPlan')));
      q('#pnbPasteGo').click(); await until(function () { return qa('#resultsTable tr.pnb-scratch-row').length === 1; }, 8000); await sleep(200);
      ck('added', qa('#resultsTable tr.pnb-scratch-row').length === 1 && /Only here/.test(txt(q('#resultsTable tr.pnb-scratch-row'))));
      ck('nothingSent', window.__calls.length === 0);
      ck('noToast', !/NOT SAVED/.test(toast()), toast());
    },
    // one row: the request as it goes over the wire, the reply in the button's place, the report again once the dialog closes
    submit: async function () {
      await open(); person(0, NEW); var hides = window.__HC_HIDES;
      ck('goOn', !go().disabled && txt(go()) === 'Submit the row');
      window.__answer = function () { return ok('%%WIRE%%'); };
      submit(0).click();
      ck('busy', txt(submit(0)) === 'Saving\u2026' && submit(0).disabled && cell(0, 0).disabled && go().disabled, txt(end(0)));
      submit(0).click(); await sent(1);
      ck('once', window.__calls.length === 1, window.__calls.length);
      var c = window.__calls[0], wire = {}; try { wire = JSON.parse(q('.pnb-rs-say', end(0)).textContent); } catch (e) { wire = { bad: txt(end(0)) }; }
      is('url', [c.url, c.type], ['plugins/forms/test_add.php', 'POST']);
      is('head', [wire.type, wire.csrf], ['application/json', '1']);
      var b = JSON.parse(wire.body || '{}'), t = b.token; delete b.token;
      is('body', b, { report: 'people', entry: 's1', action: 'add', again: false, row: ROW });
      ck('token', /^[0-9a-f]{32}$/.test(t), t);
      ck('reply', !submit(0) && q('.pnb-rs-say.is-ok', end(0)) !== null && /^Row 1: \{/.test(heard()), [end(0).innerHTML, heard()]);
      ck('locked', qa('.pnb-rs-in', trs()[0]).every(function (x) { return x.disabled; }));
      ck('done', txt(go()) === 'Done' && !go().disabled && document.activeElement === go() && txt(q('.modal-btn-secondary.pnb-paste-cancel')) === 'Close', txt(go()));
      ck('notYetRun', window.__HC_HIDES === hides);
      window.__queryResponse.data.push({ ID: '107', LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: 'Y', COMMENTS: 'Note', ACF: null });
      clearToast(); go().click(); await until(function () { return !!rowOf('107'); }, 8000);
      ck('closed', !ov());
      ck('ranAgain', !!rowOf('107') && qa('#resultsTable tr.pnb-scratch-row').length === 0);
      ck('toast', /SAVED: 1 row\./.test(toast()) && !/kept/.test(toast()), toast());
      await open(); ck('fresh', trs().length === 1 && cell(0, 0).value === '' && status() === '', status());
    },
    // a report that asks something first: the run after a save takes the answer the reader gave, and asks nothing
    prompted: async function () {
      ck('asked', window.__prompted === 1 && window.__runs.length === 1 && /Zoology/.test(window.__runs[0]), [window.__prompted, window.__runs]);
      await open(); person(0, NEW); submit(0).click(); await sent(1);
      window.__queryResponse.data.push({ ID: '107', LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: 'Y', COMMENTS: 'Note', ACF: null });
      go().click(); await until(function () { return !!rowOf('107') || !!asking(); }, 8000);
      ck('notAgain', !asking() && !!rowOf('107'), txt(asking())); ck('sameAnswer', window.__runs.length === 2 && /Zoology/.test(window.__runs[1]), window.__runs);
    },
    // the button pressed again while its row is on the way (a script, a held key: it is switched off for a mouse)
    submitdbl: async function () {
      await open(); person(0, NEW); window.__answer = function () { return Object.assign(ok(), { wait: 80 }); };
      var b = submit(0); b.click(); await sleep(10); b = submit(0); b.disabled = false; b.click(); await sent(1); await sleep(120);
      ck('once', window.__calls.length === 1, window.__calls.length);
      set(cell(0, 0), 'x'); submit(0) && submit(0).click(); await sleep(60); ck('savedStays', window.__calls.length === 1 && sayAt(0) === 'Saved');
    },
    queue: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC\nFour\tD'); await sleep(30);
      window.__answer = function () { return Object.assign(ok(), { wait: 150 }); };
      submit(0).click(); await sleep(20); submit(1).click(); submit(2).click(); await sleep(10);
      ck('waits', window.__calls.length === 1 && txt(submit(0)) === 'Saving\u2026' && txt(submit(1)) === 'Waiting\u2026' && submit(1).disabled && txt(submit(3)) === 'Submit', [window.__calls.length, txt(submit(1))]);
      ck('stillOpen', !cell(1, 0).disabled && cell(0, 0).disabled);
      set(cell(1, 0), 'Two b'); q('.pnb-rs-del', end(2)).click(); await sleep(10);
      ck('takenOut', trs().length === 3 && cell(2, 0).value === 'Four');
      await sent(2); await until(function () { return !!status(); });
      is('order', window.__calls.map(function (c) { return c.body.row.LAST_NAME; }), ['One', 'Two b']);
      ck('apart', window.__calls[1].at - window.__calls[0].at >= 130, window.__calls.map(function (c) { return c.at; }));
      ck('tally', status() === '2 rows saved. Row 3 was removed. Undo' && !!q('#pnbRsUndo') && sayAt(0) === 'Saved' && sayAt(1) === 'Saved' && txt(go()) === 'Submit the row', [status(), txt(go())]);
    },
    // the script says no: its reason stays at the row until the column it named is changed; the next try is the same row
    errors: async function () {
      await open(); person(0, ['', 'Person']);
      window.__answer = function (b, n) { return n === 0 ? no('Last name is needed.', { column: 'last_name' }) : n === 1 ? no('The database refused this row. Nothing was saved.') : ok('Saved as 7790'); };
      submit(0).click(); await sent(1);
      ck('says', sayAt(0) === 'Last name is needed.' && heard() === 'Row 1: Last name is needed.', [sayAt(0), heard()]);
      ck('tied', !!q('.pnb-rs-say', end(0)).id && cell(0, 0).getAttribute('aria-describedby') === q('.pnb-rs-say', end(0)).id && !cell(0, 1).hasAttribute('aria-describedby'), end(0).innerHTML);
      ck('marks', cell(0, 0).getAttribute('aria-invalid') === 'true' && !cell(0, 1).hasAttribute('aria-invalid') && document.activeElement === cell(0, 0));
      ck('open', !cell(0, 0).disabled && !submit(0).disabled && txt(submit(0)) === 'Submit' && txt(go()) === 'Submit the row');
      set(cell(0, 1), 'Persona'); ck('stays', sayAt(0) === 'Last name is needed.', sayAt(0));
      set(cell(0, 0), 'New'); ck('clears', sayAt(0) === null && !cell(0, 0).hasAttribute('aria-invalid'), sayAt(0));
      submit(0).click(); await sent(2);
      ck('general', /refused this row/.test(sayAt(0)) && !q('[aria-invalid]', trs()[0]), sayAt(0));
      set(cell(0, 5), 'x'); ck('generalClears', sayAt(0) === null);
      submit(0).click(); await sent(3);
      ck('saved', sayAt(0) === 'Saved as 7790' && !submit(0), sayAt(0));
      ck('sameToken', window.__calls[0].body.token === window.__calls[1].body.token && window.__calls[1].body.token === window.__calls[2].body.token);
      q('#pnbRsAdd').click(); await sleep(20); person(1, ['Second', 'One']); submit(1).click(); await sent(4);
      ck('nextToken', window.__calls[3].body.token !== window.__calls[0].body.token);
    },
    // no answer (offline): not known whether it was saved, said so; the second try carries the same token, and an answer of
    // "already saved" is told apart from a save of what was changed since
    lost: async function () {
      offline(); await open(); person(0, NEW);
      window.__answer = function (b, n) { return n === 0 ? { drop: true } : ok('Saved', { repeat: true }); };
      submit(0).click(); await sent(1);
      ck('says', /not clear whether this was saved\. Try again: it is not saved twice/.test(sayAt(0) || ''), sayAt(0));
      ck('stays', !!ov() && !q('#ssoRefreshLightbox') && !submit(0).disabled);
      ck('locked', qa('.pnb-rs-in', trs()[0]).every(function (x) { return x.disabled; }) && / The row stays as you sent it\.$/.test(sayAt(0)), sayAt(0));
      q('#pnbRsAdd').click(); await sleep(20); paste(cell(1, 0), 'Next', true); set(cell(1, 0), 'Next'); paste(cell(1, 1), 'n1\nn2', true); await sleep(30); is('nextBelow', [col(0), col(1)], [['New', 'Next', ''], ['Person', 'n1', 'n2']]);
      submit(0).click(); await sent(2);
      ck('sameToken', window.__calls[0].body.token === window.__calls[1].body.token && same(window.__calls[0].body.row, window.__calls[1].body.row));
      ck('repeatSaid', sayAt(0) === 'Saved' && !!q('.pnb-rs-say.is-ok', end(0)), sayAt(0));
    },
    // the sign-in ran out: the sign-in dialog, this one out of its way with the row kept, and the row back afterwards
    signedout: async function () {
      await open(); person(0, NEW); q('#pnbRsAdd').click(); person(1, ['Two', 'T']); clearToast();
      window.__answer = function (b, n) { return n === 0 ? { status: 403, headers: { 'X-Penumbra-Auth': 'expired' }, body: '{"error":"Access Denied."}' } : ok(); };
      go().click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(60);
      ck('signIn', !!q('#ssoRefreshLightbox') && !ov());
      ck('stopped', window.__calls.length === 1, window.__calls.length);
      ck('quiet', /^NOTICE: Your rows are kept\. After signing in, open Add rows again and submit them\.\u00d7$/.test(toast()), toast());
      q('#ssoRefreshLightbox').remove();
      await open(); ck('back', trs().length === 2 && cell(0, 0).value === 'New' && cell(0, 4).checked && status() === 'The rows you typed earlier are back.' && sayAt(0) === 'Not saved: your sign-in had expired. Sign in, then try again.', [status(), sayAt(0)]);
      submit(0).click(); await sent(2);
      ck('sameToken', window.__calls[0].body.token === window.__calls[1].body.token && sayAt(0) === 'Saved');
    },
    // the sign-in ran out between two rows: the first one IS saved, and that is said (the report cannot run again yet)
    signedhalf: async function () {
      await open(); person(0, ['One', 'O']); q('#pnbRsAdd').click(); person(1, ['Two', 'T']); clearToast(); var runs = window.__runs.length;
      window.__answer = function (b, n) { return n === 0 ? ok() : { status: 403, headers: { 'X-Penumbra-Auth': 'expired' }, body: '{"error":"Access Denied."}' }; };
      go().click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(120);
      ck('said', /SAVED: 1 row, before your sign-in expired\. Your row is kept\./.test(toast()), toast());
      ck('noRun', window.__runs.length === runs && window.__calls.length === 2, [window.__runs.length - runs, window.__calls.length]);
      q('#ssoRefreshLightbox').remove(); await open(); ck('oneBack', trs().length === 1 && cell(0, 0).value === 'Two', trs().length);
    },
    // a sign-in page where the answer should be (status 200), and a dropped connection while online: the same dialog
    signinpage: async function () {
      await open(); person(0, NEW);
      window.__answer = function (b, n) { return n === 0 ? { type: 'text/html', body: '<!DOCTYPE html><html><body>Sign in</body></html>' } : { drop: true }; };
      submit(0).click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(60);
      ck('page', !!q('#ssoRefreshLightbox') && !ov());
      q('#ssoRefreshLightbox').remove();
      await open(); submit(0).click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(60);
      ck('dropped', !!q('#ssoRefreshLightbox') && !ov() && window.__calls.length === 2);
    },
    // answers that are no answer of a script's
    answers: async function () {
      await open(); person(0, NEW);
      var says = [{ status: 404, type: 'text/html', body: '<h1>Not Found</h1>' }, { status: 500, type: 'text/plain', body: 'boom' }, { body: 'Saved!' }, no('Not for you.', {}, 403), { status: 413, type: 'text/html', body: 'too big' },
                  no('It could not be checked.', { unknown: true }, 500), { body: '{"status":"success"}' }];
      window.__answer = function (b, n) { return says[n]; };
      var got = [], stays = ' The row stays as you sent it.', still = ' It is still not clear whether the first try was saved.' + stays;
      for (var i = 0; i < says.length; i++) { submit(0).click(); await sent(i + 1); got.push(sayAt(0)); }
      ck('notFound', got[0] === 'Not saved: test_add.php is missing on the server. Tell an administrator.', got[0]);
      ck('crash', /could not be read/.test(got[1]), got[1]);
      ck('words', /could not be read/.test(got[2]), got[2]);
      ck('refused', got[3] === 'Not for you.' + still, got[3]);
      ck('plain413', got[4] === 'Not saved: the server refused it (413). Tell an administrator if it happens again.' + still, got[4]);
      ck('own500', got[5] === 'It could not be checked.' + stays, got[5]);
      ck('bare', got[6] === 'Saved', got[6]);
      ck('noSignIn', !q('#ssoRefreshLightbox'));
      ck('oneToken', window.__calls.every(function (c) { return c.body.token === window.__calls[0].body.token; }));
    },
    // several rows: one request at a time, in order; one refused does not stop the rest
    many: async function () {
      await open();
      paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC'); await sleep(30);
      ck('go', txt(go()) === 'Submit 3 rows', txt(go()));
      window.__answer = function (b) { return Object.assign(b.row.LAST_NAME === 'Two' ? no('Two is on file already.', { column: 'LAST_NAME' }) : ok(), { wait: 120 }); };
      go().click(); await sleep(60);
      ck('oneAtATime', window.__calls.length === 1 && txt(submit(0)) === 'Saving\u2026' && txt(submit(1)) === 'Waiting\u2026', window.__calls.length);
      await sent(3); await until(function () { return !!status(); });
      is('order', window.__calls.map(function (c) { return c.body.row.LAST_NAME; }), ['One', 'Two', 'Three']);
      ck('apart', window.__calls[1].at - window.__calls[0].at >= 100, window.__calls.map(function (c) { return c.at; }));
      is('ends', [sayAt(0), sayAt(1), sayAt(2)], ['Saved', 'Two is on file already.', 'Saved']);
      ck('tally', status() === '2 rows saved. 1 row was not: the reason is at the end of each.', status());
      ck('focus', document.activeElement === submit(1));
      ck('goLeft', txt(go()) === 'Submit the row');
      set(cell(1, 0), 'Twice'); go().click(); await sent(4);
      ck('onlyThat', window.__calls.length === 4 && window.__calls[3].body.row.LAST_NAME === 'Twice' && txt(go()) === 'Done');
      clearToast(); go().click(); await sleep(80); ck('toast', /SAVED: 3 rows\./.test(toast()), toast());
    },
    // cells from a spreadsheet: by the names on their first line, or from the cell they are pasted into; each as its column takes it
    paste: async function () {
      await open();
      paste(cell(0, 0), 'First name\tLAST_NAME\tunit id\tStart date\tAnimal contact\tShoe size\r\nAda\tLovelace\tbiology\t12/1/2026\tyes\t38\r\nAlan\tTuring\tPhysics\tsoon\tno\t42\r\n'); await sleep(30);
      is('byName', [0, 1].map(function (r) { return [0, 1, 2, 3, 4].map(function (c) { var e = cell(r, c); return e.type === 'checkbox' ? e.checked : e.value; }); }),
        [['Lovelace', 'Ada', 'Biology', '12/01/2026', true], ['Turing', 'Alan', '', '', false]]);
      ck('leftOut', /left out: Shoe size\./.test(status()), status());
      ck('refused', /UNIT_ID \(Physics\)/.test(status()) && /START_DATE \(soon\)/.test(status()), status());
      ck('twoLines', trs().length === 2, trs().length);
      set(cell(1, 0), 'Kept'); paste(cell(1, 1), 'X\tChemistry\nY\tBiology'); await sleep(30);
      is('byPlace', [1, 2].map(function (r) { return [0, 1, 2].map(function (c) { return cell(r, c).value; }); }), [['Kept', 'X', 'Chemistry'], ['', 'Y', 'Biology']]);
      var e = paste(cell(0, 1), 'one value'); ck('plainText', !e.defaultPrevented);
      paste(cell(0, 2), 'chemistry'); ck('onePick', cell(0, 2).value === 'Chemistry');
      paste(cell(0, 3), 'Nov 21, 2026'); ck('oneDate', cell(0, 3).value === '11/21/2026', cell(0, 3).value);
      paste(cell(0, 4), 'N'); ck('oneYes', cell(0, 4).checked === false);
      paste(cell(0, 5), 'a\nb', true); await sleep(20);
      ck('downColumn', cell(0, 5).value === 'a' && cell(1, 5).value === 'b');
      var big = []; for (var i = 0; i < 230; i++) big.push('N' + i + '\tF'); paste(cell(0, 0), big.join('\n')); await sleep(80);
      ck('cap', trs().length === 200 && /The grid holds 200 rows: 30 rows were left out\./.test(status()), trs().length + ' ' + status());
      ck('capGo', txt(go()) === 'Submit 200 rows', txt(go()));
      q('#pnbRsAdd').click(); ck('capAdd', trs().length === 200 && /Submit these first/.test(status()), status());
      ck('noneSent', window.__calls.length === 0);
    },
    // rows pasted on the page: what that always meant is still the first offer; the script's grid takes them once
    pasteopen: async function () {
      paste(document.body, 'LAST_NAME\tFIRST_NAME\tNOPE\r\nAda\tL\t1\r\nAlan\tT\t2\r\n'); await until(ov, 3000); await sleep(60);
      ck('oldFirst', !ov().classList.contains('is-rs') && names().length === 2 && qa('.pnb-rs-what input')[1].checked);
      pickWay('New person'); await sleep(30);
      is('filled', trs().map(function (t, r) { return [cell(r, 0).value, cell(r, 1).value]; }), [['Ada', 'L'], ['Alan', 'T']]);
      ck('says', /left out: NOPE/.test(status()), status());
      submit(0).click(); await sent(1); ck('one', sayAt(0) === 'Saved' && trs().length === 2);
      pickWay('Rows for this view, or an import'); await sleep(20); pickWay('New person'); await sleep(30);
      is('notTwice', trs().map(function (t, r) { return cell(r, 0).value; }), ['Alan']);
    },
    // rows typed earlier and pasted ones together do not fit: how many were left out is said
    pastemany: async function () {
      var lines = function (n, p) { var o = []; for (var i = 0; i < n; i++) { o.push(p + i + '\tF'); } return o.join('\r\n'); };
      await open(); paste(cell(0, 0), lines(50, 'Typed')); await sleep(40); q('.modal-btn-secondary.pnb-paste-cancel').click(); await until(function () { return !ov(); });
      paste(document.body, 'LAST_NAME\tFIRST_NAME\r\n' + lines(180, 'Pasted')); await until(ov, 3000); await sleep(100); pickWay('New person'); await sleep(60);
      is('both', [trs().length, cell(0, 0).value, cell(50, 0).value, cell(199, 0).value], [200, 'Typed0', 'Pasted0', 'Pasted149']);
      ck('says', /30 rows were left out/.test(status()) && /typed earlier are back/.test(status()), status());
    },
    // none of the pasted columns are the script's: said, not a grid of empty rows
    pasteother: async function () {
      paste(document.body, 'A\tB\r\n1\t2\r\n3\t4\r\n'); await until(ov, 3000); await sleep(60);
      pickWay('New person'); await sleep(30);
      ck('says', /None of these columns belong to New person: A, B\./.test(status()), status());
      ck('oneEmpty', trs().length === 1 && cell(0, 0).value === '' && go().disabled);
    },
    // a date typed halfway (real keys: the box holds no value and tells nobody): it counts as typed, and is not sent as empty
    half: async function () {
      await open(); set(cell(0, 1), 'P'); cell(0, 3).focus();
      await keys('12/2'); ck('halfTyped', cell(0, 3).value === '12/2' && cell(0, 3).getAttribute('aria-invalid') === null, cell(0, 3).value);
      submit(0).click(); await until(function () { return !!sayAt(0); });
      ck('notSent', window.__calls.length === 0 && sayAt(0) === 'START_DATE: \u201c12/2\u201d is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027.', sayAt(0));
      ck('marked', cell(0, 3).getAttribute('aria-invalid') === 'true');
      cell(0, 3).setSelectionRange(9, 9); await keys('5/2026'); ck('whole', cell(0, 3).value === '12/25/2026' && sayAt(0) === null, [cell(0, 3).value, sayAt(0)]);
      submit(0).click(); await sent(1); ck('sent', window.__calls.length === 1 && window.__calls[0].body.row.START_DATE === '2026-12-25');
    },
    // a year typed with two digits is the year 26 to a browser's date box: said, not sent
    years: async function () {
      await open(); set(cell(0, 0), 'P'); set(cell(0, 1), 'Q'); cell(0, 3).focus();
      await keys('12/23/26'); cell(0, 5).focus(); await sleep(40);
      ck('typed', cell(0, 3).value === '12/23/26' && cell(0, 3).getAttribute('aria-invalid') === 'true', cell(0, 3).value);
      submit(0).click(); await until(function () { return !!sayAt(0) || window.__calls.length; }); await sleep(60);
      ck('notSent', window.__calls.length === 0 && sayAt(0) === 'START_DATE: type the year in full, with four digits.', [window.__calls.length && window.__calls[0].body.row, sayAt(0)]);
      ck('marked', cell(0, 3).getAttribute('aria-invalid') === 'true');
      cell(0, 3).focus(); cell(0, 3).select(); await keys('12232026'); ck('mended', cell(0, 3).value === '12232026' && sayAt(0) === null, [cell(0, 3).value, sayAt(0)]);
      submit(0).click(); await sent(1); ck('sent', window.__calls.length === 1 && window.__calls[0].body.row.START_DATE === '2026-12-23');
    },
    // a grid full of saved rows takes more: they are in the database, and make room
    full: async function () {
      await open(); var rows = []; for (var i = 0; i < 200; i++) { rows.push('Last' + i + '\tF'); } paste(cell(0, 0), rows.join('\r\n')); await sleep(50);
      set(cell(199, 0), ''); set(cell(199, 1), ''); q('#pnbRsAdd').click(); await sleep(30); ck('fullSaid', trs().length === 200 && /holds 200/.test(status()), [trs().length, status()]);
      set(cell(199, 0), 'Last199'); go().click(); await until(function () { return window.__calls.length === 200 && !/Saving/.test(txt(go())); }, 30000); await sleep(60);
      ck('allSaved', /200 rows saved/.test(status()), [status(), window.__calls.length]);
      q('#pnbRsAdd').click(); await sleep(60); ck('room', trs().length === 1 && cell(0, 0).value === '' && !cell(0, 0).disabled && document.activeElement === cell(0, 0) && !/Submit these/.test(status()), [trs().length, status()]);
      paste(cell(0, 0), 'Next\tOne\r\nNext\tTwo'); await sleep(40); go().click(); await sent(202); await sleep(60); ck('more', sayAt(1) === 'Saved' && window.__calls[201].body.row.FIRST_NAME === 'Two', sayAt(1));
    },
    fullpaste: async function () {
      await open(); var rows = []; for (var i = 0; i < 200; i++) { rows.push('Last' + i + '\tF'); } paste(cell(0, 0), rows.join('\r\n')); await sleep(50);
      window.__answer = function (b, n) { return n === 0 ? no('No.') : ok(); };
      go().click(); await until(function () { return window.__calls.length === 200 && !/Saving/.test(txt(go())); }, 30000); await sleep(60); ck('oneLeft', /199 rows saved/.test(status()), status());
      paste(cell(0, 0), 'A\tOne\r\nB\tTwo\r\nC\tThree'); await sleep(60);
      is('fits', [trs().length, cell(0, 0).value, cell(2, 1).value, /left out/.test(status() || '')], [3, 'A', 'Three', false]);
      go().click(); await sent(203); await sleep(60); ck('sent', sayAt(2) === 'Saved' && window.__calls[202].body.row.FIRST_NAME === 'Three', sayAt(2));
    },
    // closed with a row on its way and opened again: it lands under the new dialog, and nothing typed there is touched
    reopen: async function () {
      await open(); person(0, NEW); window.__answer = function (b, n) { return Object.assign(ok('Saved'), { wait: n === 0 ? 900 : 0 }); }; clearToast(); var runs = window.__runs.length;
      submit(0).click(); await sleep(60); await cancel(); ck('saving', /SAVING: 1 row is still on its way\./.test(toast()), toast());
      await open(); set(cell(0, 0), 'Second'); cell(0, 1).focus(); await until(function () { return /SAVED: 1 row/.test(toast()); }, 6000); await sleep(400);
      ck('said', /^SAVED: 1 row\.\u00d7$/.test(toast()), [toast(), Math.round(performance.now()), performance.getEntriesByType('resource').filter(function (e) { return /plugins\/forms/.test(e.name); }).map(function (e) { return [e.startTime, e.requestStart, e.responseStart, e.responseEnd].map(Math.round); })]); ck('stillThere', !!ov() && cell(0, 0).value === 'Second' && trs().length === 1, !!ov());
      ck('notUnder', window.__runs.length === runs, window.__runs.length - runs);   // the report does not run under somebody's typing
      ck('focus', document.activeElement === cell(0, 1), document.activeElement && document.activeElement.outerHTML.slice(0, 100));
      set(cell(0, 0), ''); await cancel(); await until(function () { return window.__runs.length > runs; }, 4000); ck('owed', window.__runs.length === runs + 1, window.__runs.length - runs);   // but once it is closed, saved here or not
      await until(function () { return !!rowOf('101'); }); await sleep(300); await open(); set(cell(0, 0), 'Second'); submit(0).click(); await sent(2); await sleep(60); ck('goesOn', sayAt(0) === 'Saved' && window.__calls[1].body.row.LAST_NAME === 'Second');
    },
    // the choices on top by keyboard: the arrows walk through all of them; a click goes on to the first cell
    waykeys: async function () {
      await open(); var r = qa('.pnb-rs-what input'), at = function () { return qa('.pnb-rs-what input').indexOf(document.activeElement); };
      r[0].focus(); key(r[0], 'ArrowDown'); r[1].focus(); r[1].click(); await sleep(60); is('second', [at(), r[1].checked], [1, true]);
      key(r[1], 'ArrowDown'); r[0].focus(); r[0].click(); await sleep(60); is('andBack', [at(), ov().classList.contains('is-rs')], [0, true]);
      r[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); r[1].click(); await sleep(40); r[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); r[0].click(); await sleep(60);
      ck('clicked', document.activeElement === cell(0, 0), document.activeElement && document.activeElement.className);
    },
    // while a row is on its way the choice on top waits: the grid shown is always the one that is chosen
    waybusy: async function () {
      await open(); person(0, NEW); window.__answer = function () { return Object.assign(ok('Saved'), { wait: 500 }); };
      submit(0).click(); await sleep(60); pickWay('Rows for this view, or an import'); await sleep(40);
      var agree = function () { return ov().classList.contains('is-rs') === qa('.pnb-rs-what input')[0].checked; };
      ck('during', agree(), qa('.pnb-rs-what input').map(function (r) { return r.checked; }));
      await sent(1); ck('after', agree() && sayAt(0) === 'Saved', [ov().className, sayAt(0)]);
      pickWay('Rows for this view, or an import'); await sleep(40); ck('free', agree() && !ov().classList.contains('is-rs'));
    },
    // a reload or another page over rows that were typed, or one on its way: the browser asks first
    leaving: async function () {
      var asks = function () { var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
      is('nothing', [asks(), (await open(), asks())], [false, false]);
      person(0, NEW); ck('typed', asks());
      window.__answer = function () { return Object.assign(ok('Saved'), { wait: 500 }); };
      submit(0).click(); await sleep(60); ck('onItsWay', asks()); await until(function () { return sayAt(0) === 'Saved'; }); ck('saved', !asks());
      q('#pnbRsAdd').click(); person(1, ['Two', 'T']); submit(1).click(); await sleep(60); q('.modal-btn-secondary.pnb-paste-cancel').click(); await until(function () { return !ov(); });
      ck('closedOnItsWay', asks()); await sent(2); await until(function () { return !asks(); }); ck('then', !asks(), [M()._internals.busy(), M().holds(), toast()]);
      await until(function () { return !!rowOf('102') && !!linkIn('102'); }, 8000); await sleep(500);   // the report ran again for the rows above
      linkIn('102').click(); await sleep(30); ck('link', asks()); await sent(3); await until(function () { return !asks(); }); ck('linkThen', !asks());
    },
    // the Save dialog's real save: the list goes with the report, and the grid stops asking for it
    savereal: async function () {
      window._penumbraSaveScripts[0].label = 'New enrollee'; M().draw();
      await open(); ck('before', /Save the report first/.test(status()) && names()[0] === 'New enrollee', [status(), names()]); key(cell(0, 0), 'Escape'); await sleep(60);
      q('#serverSaveIdInput').value = 'people'; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0; }, 6000); await sleep(300);
      var sv = window.__saves[0] || {}, st = sv.state_data; if (typeof st === 'string') st = JSON.parse(st);
      ck('sent', !!st && same(st.viewOptions.saveScripts.map(function (e) { return e.label; }), ['New enrollee', 'Mark received']), st && st.viewOptions);
      await open(); ck('after', status() === '', status());
    },
    look: look, lookdark: look,
    // a dropped file fills in rows the same way, for someone whose only way is the script
    readerclosed: async function () {
      ck('cardButton', !!(await card()));
      await open();
      ck('title', txt(q('#pnbPasteTitle')) === 'New person', txt(q('#pnbPasteTitle')));
      ck('noQuestion', !vis(q('.pnb-rs-what')) && ov().classList.contains('is-rs'));
      person(0, NEW); submit(0).click(); await sent(1);
      ck('sends', sayAt(0) === 'Saved' && window.__calls[0].body.entry === 's1');
      go().click(); await until(function () { return !ov(); }); await sleep(400);
      paste(document.body, 'LAST_NAME\tFIRST_NAME\r\nAda\tL\r\n'); await until(ov, 3000); await sleep(60);
      ck('pasteOpens', !!ov() && ov().classList.contains('is-rs') && cell(0, 0).value === 'Ada');
      ck('can', window.PenumbraAddRows.can() === true);
      key(cell(0, 0), 'Escape'); await sleep(60);
      var dt = new DataTransfer(); dt.items.add(new File(['LAST_NAME,FIRST_NAME\r\nGrace,H\r\nAlan,T\r\n'], 'people.csv', { type: 'text/csv' }));
      document.body.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true })); await sleep(60);
      ck('dropSays', /to fill in rows to submit/.test(txt(q('#importDragOverlay p'))), txt(q('#importDragOverlay p')));
      document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await until(ov, 6000); await sleep(150);
      ck('dropFills', trs().length === 3 && cell(1, 0).value === 'Grace' && cell(2, 1).value === 'T', trs().map(function (t, r) { return cell(r, 0).value; }));
    },
    // a reader with Add Rows on has their own view as the other way; nothing about imports
    reader: async function () {
      await open();
      is('choices', names(), ['New person', 'Rows for this view only (not saved)']);
      ck('panelHidden', !vis(q('#saveScriptsConfig')) && !txt(q('#saveScriptsConfig')));
    },
    // who is offered what
    who: async function () {
      is('reader', M().choices().map(function (e) { return e.label; }), ['All', 'Mine']);
      ck('forReaders', M().forReaders() === true);
      window.penumbra_vars.isAdmin = true;
      is('editor', M().choices().map(function (e) { return e.label; }), ['All', 'Mine', 'Theirs', 'Editors']);
      window.penumbra_vars.isAdmin = false; window.penumbra_vars.currentUserKey = '';
      is('nobody', M().choices(), []);
      window.penumbra_vars.currentUserKey = 'harness';
      window._penumbraSaveScripts = [{ id: 's1', use: 'add', label: 'E', script: 'a.php', who: 'edit', columns: [{ name: 'A' }] }];
      ck('forEditorsOnly', M().forReaders() === false && M().choices().length === 0);
    },
    // only on the saved report itself
    gates: async function () {
      var n = function () { return M().choices().length; }, was = n(), out = {};
      var v = window.penumbra_vars, P = window.Penumbra;
      window._penumbraJournalExploring = true; out.exploring = n(); window._penumbraJournalExploring = false;
      document.body.classList.add('snapshot-comparison-active'); out.comparison = n(); document.body.classList.remove('snapshot-comparison-active');
      v.asOf = '2026-01-01'; out.asOf = n(); v.asOf = null; v.snapAsOf = 'x'; out.snapAsOf = n(); v.snapAsOf = null;
      var id = P.journalReportId; P.journalReportId = ''; out.unsaved = n(); P.journalReportId = id;
      window.__T_SET('snap', true); out.snapshot = n(); window.__T_SET('snap', false);
      window.__T_SET('imp', true); out.imported = n(); window.__T_SET('imp', false);
      window.__T_SET('enc', true); out.sealed = n(); window.__T_SET('enc', false);
      is('none', out, { exploring: 0, comparison: 0, asOf: 0, snapAsOf: 0, unsaved: 0, snapshot: 0, imported: 0, sealed: 0 });
      ck('back', was === 1 && n() === 1, [was, n()]);
    },
    // a report with no save scripts: the dialog is what it was
    noscripts: async function () {
      await open();
      ck('plain', !q('.pnb-rs-what') && !q('.pnb-rs-old') && !q('#pnbRsGo') && !ov().classList.contains('is-rs') && !!q('#pnbRowsGrid'));
      ck('panelNone', /Save scripts/.test(txt(q('#saveScriptsConfig'))) && txt(q('#saveScriptsConfig .pnb-rs-count')) === 'none', txt(q('#saveScriptsConfig')));
    },
    // typed and not sent: Cancel keeps it for this page, a stray click outside does not close over it
    keep: async function () {
      await open(); person(0, ['Half', 'Done']); clearToast();
      ov().dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(60);
      ck('outsideHolds', !!ov());
      q('.modal-btn-secondary.pnb-paste-cancel').click(); await sleep(80);
      ck('closed', !ov());
      ck('toast', /^NOT SAVED: 1 row\. It is kept in Add rows until you leave this page\.\u00d7$/.test(toast()), toast());
      var hides = window.__HC_HIDES;
      await open();
      ck('back', cell(0, 0).value === 'Half' && cell(0, 1).value === 'Done' && status() === 'The row you typed earlier is back. It has not been saved.', status()); is('calm', q('#pnbPasteStatus').classList.contains('save-error'), false);
      ck('noRun', window.__HC_HIDES === hides);
      set(cell(0, 0), ''); set(cell(0, 1), '');
      ov().dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(60);
      ck('outsideCloses', !ov());
      await open(); ck('gone', cell(0, 0).value === '' && status() === '', status());
      set(cell(0, 0), 'Esc'); q('#pnbRsAdd').click(); set(cell(1, 0), 'Two'); clearToast(); key(cell(0, 0), 'Escape'); await sleep(80);
      ck('escKeeps', !ov() && /^NOT SAVED: 2 rows\. They are kept in Add rows until you leave this page\.\u00d7$/.test(toast()), toast());
      await open(); ck('bothBack', trs().length === 2 && /The rows you typed earlier are back/.test(status()), status());
      q('.pnb-rs-del', end(0)).click(); await sleep(20);
      ck('removes', trs().length === 1 && cell(0, 0).value === 'Two' && cell(0, 0).getAttribute('aria-label') === 'LAST_NAME, row 1' && document.activeElement === cell(0, 0));
      q('.pnb-rs-del', end(0)).click(); await sleep(20); ck('lastEmpties', trs().length === 1 && cell(0, 0).value === '' && go().disabled);
    },
    // two scripts: each keeps its own rows while the other is on screen
    two: async function () {
      await open();
      is('choices', names(), ['New person', 'Visit <b>', 'Rows for this view, or an import']);
      ck('escaped', !q('.pnb-rs-what b'));
      person(0, ['Adams', 'R']); pickWay('Visit <b>'); await sleep(30);
      is('heads', qa('.pnb-rs-grid thead th').map(txt), ['Row', 'LAST_NAME', 'FIRST_NAME', 'UNIT_ID', 'COMMENTS', 'Submit']);
      ck('empty', cell(0, 0).value === '');
      set(cell(0, 0), 'V'); set(cell(0, 3), true); pickWay('New person'); await sleep(30);
      ck('firstBack', cell(0, 0).value === 'Adams');
      submit(0).click(); await sent(1); pickWay('Visit <b>'); await sleep(30); submit(0).click(); await sent(2);
      is('each', window.__calls.map(function (c) { return [c.url, c.body.entry]; }), [['plugins/forms/test_add.php', 's1'], ['plugins/forms/visit.php', 's3']]);
      ck('toggle', window.__calls[1].body.row.COMMENTS === true);
      clearToast(); q('.modal-btn-secondary.pnb-paste-cancel').click(); await sleep(80);
      ck('toast', /SAVED: 2 rows\./.test(toast()), toast());
    },
    // the keys of the grid: Enter goes down and adds a row, and never submits
    keys: async function () {
      await open(); set(cell(0, 1), 'A'); key(cell(0, 1), 'Enter');
      ck('adds', trs().length === 2 && document.activeElement === cell(1, 1));
      key(cell(1, 1), 'Enter'); ck('emptyStays', trs().length === 2);
      key(cell(1, 1), 'ArrowUp'); ck('up', document.activeElement === cell(0, 1));
      key(cell(0, 1), 'ArrowDown'); ck('down', document.activeElement === cell(1, 1));
      key(cell(0, 2), 'Enter'); key(cell(0, 3), 'Enter'); key(cell(0, 4), 'Enter'); await sleep(40);
      ck('neverSends', window.__calls.length === 0 && !!ov());
      ck('goOne', txt(go()) === 'Submit the row' && !go().disabled);
    },
    // where the focus is once the page's accessibility layer has given the new dialog its own: the first cell, or, for the ways
    // the dialog had, the field it would be in on a report without scripts - never the choice on top
    firstfocus: async function () {
      var at = function () { var a = document.activeElement; return a && ov() && ov().contains(a) ? [a.tagName, a.id, a.name || '', a.className].join(' ').trim() : 'outside'; };
      var opens = async function (how) { await how(); if (!(await until(ov, 2000))) throw new Error('no dialog'); await sleep(160); var r = at(); q('#pnbPasteOverlay .pnb-paste-cancel').click(); if (!(await until(function () { return !ov(); }, 2000))) throw new Error('still open'); clearToast(); await sleep(60); return r; };
      var card1 = async function () { (await card()).click(); }, pasted = async function () { document.activeElement.blur(); paste(document.body, 'LAST_NAME\tFIRST_NAME\nPat\tKim\nLee\tOrr'); };
      await open(); await sleep(90); ck('cell', document.activeElement === cell(0, 0), at()); q('#pnbPasteOverlay .pnb-paste-cancel').click(); await until(function () { return !ov(); }, 2000); await sleep(60);
      var withOnes = await opens(pasted), list = window._penumbraSaveScripts; window._penumbraSaveScripts = [];
      var without = await opens(pasted), typedWithout = await opens(card1); window._penumbraSaveScripts = list;
      ck('pasted', withOnes === without && withOnes !== 'outside', [withOnes, without]); ck('bare', typedWithout !== 'outside', typedWithout);
    },
    // the header and the end of each line are pinned over what scrolls: a cell that gets the focus is never left under them
    covered: async function () {
      var W = /Firefox/.test(navigator.userAgent) ? 320 : 15;   // it scrolls by itself after the focus (quicktabs)
      await open(); var box = function () { return q('.pnb-rs-scroll'); }, i, c, a = [], b = [], up = []; box().style.width = '430px';   // as a form with more columns than there is room for
      var under = function (el) {   // how much of it is out of sight: right, left, top, bottom
        var r = el.getBoundingClientRect(), o = box().getBoundingClientRect(), e = q('.pnb-rs-grid thead .pnb-rs-end').getBoundingClientRect(), z = o.height / box().offsetHeight, x = o.left + box().clientLeft * z, y = o.top + (box().clientTop + box().clientHeight) * z;   // z: the dialog is zoomed at Compact and Easy Read
        return [r.right - e.left, x - r.left, e.bottom - r.top, r.bottom - y].map(function (n) { return Math.max(0, Math.round(n)); }).join(' ');
      };
      ck('scrolls', box().scrollWidth > box().clientWidth + 200, [box().scrollWidth, box().clientWidth]); is('atOnce', getComputedStyle(box()).transitionProperty, 'none');
      for (c = 0; c < 6; c++) { cell(0, c).focus(); await sleep(W); a.push(under(cell(0, c))); }
      for (c = 5; c >= 0; c--) { cell(0, c).focus(); await sleep(W); b.push(under(cell(0, c))); }
      var clear = function (n) { return Array.apply(null, Array(n)).map(function () { return '0 0 0 0'; }); };
      is('along', a, clear(6)); is('back', b, clear(6));
      cell(0, 0).focus(); await sleep(W); box().scrollLeft = 0; await sleep(W);   // a press on a cell that shows in part does not move it away from the pointer
      var part = under(cell(0, 2)); cell(0, 2).dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); cell(0, 2).focus(); await sleep(W);
      var held = under(cell(0, 2)); cell(0, 2).dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); cell(0, 0).focus(); cell(0, 2).focus(); await sleep(W);
      ck('press', part !== '0 0 0 0' && held === part && under(cell(0, 2)) === '0 0 0 0', [part, held, under(cell(0, 2))]);
      person(0, ['New', 'Person', 'Chemistry', '2026-12-01']); cell(0, 1).focus(); box().scrollLeft = 0; await sleep(W);
      window.__answer = function () { return no('This is a long refusal about the first name, so the end of the line takes more room.', { column: 'FIRST_NAME' }); };
      var was = end(0).offsetWidth, first = null, see = function (e) { if (first === null && e.target === cell(0, 1)) { first = ''; setTimeout(function () { first = under(cell(0, 1)); }, 0); } };   // at once, not after a jump
      submit(0).focus({ preventScroll: true }); box().scrollLeft = 0; document.addEventListener('focusin', see); submit(0).click(); await sent(1); await sleep(40); document.removeEventListener('focusin', see);
      ck('refused', document.activeElement === cell(0, 1) && end(0).offsetWidth > was + 40 && first === '0 0 0 0' && under(cell(0, 1)) === '0 0 0 0', [was, end(0).offsetWidth, first, under(cell(0, 1))]);
      paste(cell(0, 0), Array.apply(null, Array(30)).map(function (_, k) { return 'Name' + k; }).join('\n'), true); await sleep(40);
      cell(29, 0).focus(); await sleep(30); var low = box().scrollTop;
      for (i = 29; i > 0; i--) { key(cell(i, 0), 'ArrowUp'); await sleep(8); up.push(under(cell(i - 1, 0))); }
      ck('up', low > 100 && document.activeElement === cell(0, 0) && up.every(function (x) { return x === '0 0 0 0'; }), [low, up.filter(function (x) { return x !== '0 0 0 0'; }).slice(0, 4)]);
    },
    // a lookup: the list from the third letter, the pick's ID sent; a typed name that is on the list is the pick
    lookup: async function () {
      await open(); pickWay('Visit <b>'); await sleep(30); set(cell(0, 0), 'V');
      var L = cell(0, 1), items = function () { return qa('.ui-autocomplete li').filter(vis).map(txt); };
      L.focus(); L.value = 'smi'; L.dispatchEvent(new Event('input', { bubbles: true })); await until(function () { return items().length > 0; });
      is('list', items(), ['Smith, Jo', 'Smith, Al (ID 901)', 'Smithers, Bo', 'Smith, Al (ID 903)']);
      is('asks', window.__looks[0], { short_id: 'people', jfield: 'sup', term: 'smi' });
      key(L, 'Escape'); await sleep(40); ck('escListOnly', !!ov() && items().length === 0);
      L.value = 'smit'; L.dispatchEvent(new Event('input', { bubbles: true })); await until(function () { return items().length > 0; });
      qa('.ui-autocomplete li').filter(vis)[0].querySelector('div').click(); await sleep(60);
      ck('picked', L.value === 'Smith, Jo', L.value);
      submit(0).click(); await sent(1);
      ck('sendsId', window.__calls[0].body.row.FIRST_NAME === '900', window.__calls[0].body.row);
      q('#pnbRsAdd').click(); await sleep(20); set(cell(1, 0), 'W'); set(cell(1, 1), 'Smithers, Bo'); submit(1).click(); await sent(2);
      ck('typedExact', window.__calls[1] && window.__calls[1].body.row.FIRST_NAME === '902', window.__calls[1] && window.__calls[1].body.row);
      q('#pnbRsAdd').click(); await sleep(20); set(cell(2, 0), 'X'); set(cell(2, 1), 'Nobody'); submit(2).click(); await until(function () { return !!sayAt(2); });
      ck('strictNo', sayAt(2) === 'FIRST_NAME: pick a value from the list.' && window.__calls.length === 2, sayAt(2));
      set(cell(2, 1), 'Smith, Al'); submit(2).click(); await until(function () { return !!sayAt(2); });
      ck('twins', /more than one entry is called that/.test(sayAt(2) || '') && window.__calls.length === 2, sayAt(2));
      set(cell(2, 1), 'Sm'); submit(2).click(); await until(function () { return !!sayAt(2); });
      ck('short', sayAt(2) === 'FIRST_NAME: pick a value from the list.' && window.__calls.length === 2, sayAt(2));
      set(cell(2, 1), ''); set(cell(2, 2), 'Dr. Who'); submit(2).click(); await sent(3);
      ck('freeText', window.__calls[2] && window.__calls[2].body.row.UNIT_ID === 'Dr. Who' && window.__calls[2].body.row.FIRST_NAME === '', window.__calls[2] && window.__calls[2].body.row);
      window.__lookAnswer = function () { return { fail: 404, json: { error: 'This lookup column is not available on this report now. Reload the page.' } }; };
      q('#pnbRsAdd').click(); await sleep(20); set(cell(3, 0), 'Y'); set(cell(3, 1), 'Smith, Jo'); submit(3).click(); await until(function () { return !!sayAt(3); });
      ck('fails', /not available on this report/.test(sayAt(3) || '') && window.__calls.length === 3, sayAt(3));
    },
    // closed while a row is on its way: the answer still counts
    busyclose: async function () {
      await open(); person(0, NEW); clearToast(); var hides = window.__HC_HIDES;
      window.__answer = function (b, n) { return n === 0 ? Object.assign(ok(), { wait: 250 }) : Object.assign(no('Too late.'), { wait: 250 }); };
      submit(0).click(); await sleep(40);
      ov().dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(20); ck('holds', !!ov());
      key(document.activeElement, 'Escape'); await sleep(40); ck('closes', !ov());
      ck('notYet', /^SAVING: 1 row is still on its way\. You will see here what becomes of it\.\u00d7$/.test(toast()), toast());
      await until(function () { return /SAVED/.test(toast()); }); ck('saved', /SAVED: 1 row\./.test(toast()), toast());
      await until(function () { return window.__HC_HIDES > hides; }, 6000); ck('ran', window.__HC_HIDES > hides);
      await sleep(300); await open(); person(0, NEW); clearToast(); submit(0).click(); await sleep(40); key(document.activeElement, 'Escape');
      await until(function () { return /NOT SAVED/.test(toast()); }); ck('refused', /NOT SAVED: Too late\. The row is kept in Add rows until you leave this page\./.test(toast()), toast());
      await open(); ck('back', cell(0, 0).value === 'New');
    },
    // a link in the table: the row of that link goes, hidden columns with it, and the reply takes the link's place in the cell
    link: async function () {
      window.__answer = function () { return Object.assign(ok('Received <b>today</b>'), { wait: 60 }); };
      var h = window._pnbRowSaveHost, r3 = h.row(h.rowIndex(rowOf('103'))), old = r3.get('FIRST_NAME');
      r3.set('FIRST_NAME', '@@HTML<img src="data:,x" onerror="window.__PWN=1">Kit');
      var a = linkIn('103'); a.click(); a.click(); r3.set('FIRST_NAME', old);
      ck('busy', a.getAttribute('aria-busy') === 'true' && /Saving/.test(acf('103')), acf('103')); ck('textLeft', acfText('103') === 'Due Mark received today', acfText('103'));
      await sent(1); ck('once', window.__calls.length === 1);
      var c = window.__calls[0], b = Object.assign({}, c.body); delete b.token;
      is('url', [c.url, c.type], ['plugins/forms/test_received.php', 'POST']);
      is('row', b, { report: 'people', action: 'link', again: false, row: { ID: '103', LAST_NAME: 'O\'Brien', FIRST_NAME: 'Kit', UNIT_ID: 'Biology', START_DATE: '2026-05-20', ANIMAL_CONTACT: 'Y', COMMENTS: 'R&D <lab>', ACF: 'Due Mark received today' } });
      ck('token', /^[0-9a-f]{32}$/.test(c.body.token));
      await sleep(150); ck('inert', window.__PWN === undefined);
      ck('inPlace', acf('103') === 'Due Received <b>today</b> today' && !linkIn('103'), acf('103'));
      // cards, and rows drawn on scrolling, are made from the row's data
      is('dataToo', r3.get('ACF'), '@@HTML<b>Due</b> <span class="pnb-rs-done">Received &lt;b&gt;today&lt;/b&gt;</span> <i>today</i>');
      ck('others', !!linkIn('101') && !!linkIn('102') && acf('101') === 'Mark received');
      var hides = window.__HC_HIDES;
      window.jQuery('#resultsTable th').filter(function () { return /LAST_NAME/i.test(this.textContent); }).first().trigger('click'); await sleep(500);
      ck('sortKeeps', /Received <b>today<\/b>/.test(acf('103') || '') && !linkIn('103'), acf('103'));
      ck('noRun', window.__HC_HIDES === hides || !!rowOf('103'));
    },
    // the script says no to a link: its reason beside the link, which is still there to try again
    linkerr: async function () {
      offline();
      var says = [no('Already marked.'), { drop: true }, ok('Received', { repeat: true })];
      window.__answer = function (b, n) { return says[n]; };
      linkIn('101').click(); await sent(1);
      ck('says', acf('101') === 'Mark received Already marked.' && heard() === 'Already marked.', [acf('101'), heard()]); ck('textLeft', acfText('101') === 'Mark received', acfText('101'));
      await sleep(2300); ck('stays', /Already marked\./.test(acf('101')));
      linkIn('101').click(); await sent(2); ck('lost', /not clear whether this was saved/.test(acf('101')), acf('101'));
      linkIn('101').click(); await sent(3); ck('then', acf('101') === 'Received' && !linkIn('101'), acf('101'));
      var t = window.__calls.map(function (c) { return c.body.token; });
      ck('tokens', t[0] !== t[1] && t[1] === t[2], t);
    },
    // the report ran again while a link was saving, and its rows have moved: the reply goes to the person who was clicked
    linkrun: async function () {
      var all = window.__queryResponse.data, again = async function (rows, has) { var h = window.__HC_HIDES; window.__queryResponse = { data: rows }; window.jQuery('#executeQuery').trigger('click'); await until(function () { return window.__HC_HIDES > h && has(); }, 8000); await sleep(200); };
      var top = Object.assign({}, all[0], { ID: '100', LAST_NAME: 'Zeta' }), without = function () { return ['100', '101', '102', '103', '104', '105', '106'].filter(function (id) { return /Received now/.test(acf(id) || ''); }); };
      window.__answer = function () { return Object.assign(ok('Received now'), { wait: 2500 }); };
      linkIn('102').click(); await again([top].concat(all), function () { return !!rowOf('100'); });
      ck('stillGoing', window.__calls.length === 1 && !without().length, without());
      await until(function () { return without().length || /Received now/.test(toast()); }, 6000); await sleep(100);
      is('rightOne', [without(), acf('102')], [['102'], 'Received now']);
      // this time the new run has the change already: nothing to mark, and nobody else is
      clearToast(); window.__answer = function () { return Object.assign(ok('Received now'), { wait: 2500 }); };
      var done = all.map(function (r) { return r.ID === '106' ? Object.assign({}, r, { ACF: 'On file' }) : r; });
      linkIn('106').click(); await again(done, function () { return !rowOf('100') && acf('106') === 'On file'; }); await until(function () { return without().length || /Received now/.test(toast()); }, 6000); await sleep(100);
      is('nobodyElse', [without(), acf('106'), /Received now/.test(toast())], [[], 'On file', true]);
      // refused after the rows moved: the reason is not lost
      clearToast(); window.__answer = function () { return Object.assign(no('Already marked.'), { wait: 2500 }); };
      linkIn('101').click(); await again([top].concat(done), function () { return !!rowOf('100'); }); await until(function () { return /Already marked/.test(document.body.textContent); }, 6000); await sleep(60);
      ck('refusalSaid', /Already marked/.test(acf('101') || '') && !/Already marked/.test(acf('100') || ''), [acf('100'), acf('101'), toast()]);
    },
    // a sort draws the table anew while a link is on its way: its copy is the same link, not another one to click
    linksort: async function () {
      var sort = async function () { window.jQuery('#resultsTable th').filter(function () { return /LAST_NAME/i.test(this.textContent); }).first().trigger('click'); await sleep(500); };
      var a = linkIn('102'); window.__answer = function () { return Object.assign(ok('Received now'), { wait: 1800 }); };
      a.click(); await sort(); var b = linkIn('102'); ck('redrawn', !!b && (b !== a || document.contains(a)), !!b);
      b.click(); await sleep(60); ck('sameOne', /Saving/.test(acf('102')) && window.__calls.length === 1, [acf('102'), window.__calls.length]);
      await until(function () { return /Received now/.test(acf('102') || ''); }, 5000); is('said', [acf('102'), window.__calls.length], ['Received now', 1]);
      // no answer, a sort, and once more: the token is the row's, so a saved one is not saved twice
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
      window.__answer = function (body, n) { return n === 1 ? { drop: true } : ok('Received', { repeat: true }); };
      linkIn('103').click(); await sent(2); await sleep(60); await sort(); linkIn('103').click(); await sent(3); await sleep(60);
      ck('oneToken', window.__calls[1].body.token === window.__calls[2].body.token && window.__calls[0].body.token !== window.__calls[1].body.token);
      // refused while the table was drawn anew: the reason stands beside the link that is there now
      window.__answer = function () { return Object.assign(no('Already marked.'), { wait: 1500 }); };
      linkIn('101').click(); await sort(); await until(function () { return /Already marked/.test(document.body.textContent); }, 5000);
      ck('refused', acf('101') === 'Mark received Already marked.' && linkIn('101').getAttribute('aria-busy') === null, acf('101'));
    },
    // (a measurement, not a check: only when asked for) typing in a full grid
    zspeed: async function () {
      await open(); var rows = []; for (var i = 0; i < 200; i++) { rows.push(['Last' + i, 'First' + i, 'Biology', '12/23/2026', 'yes', 'note ' + i].join('\t')); }
      var t0 = performance.now(); paste(cell(0, 0), rows.join('\r\n')); var t1 = performance.now(); await sleep(300);
      var el = cell(100, 1), t2 = performance.now(); for (i = 0; i < 10; i++) { set(el, 'x' + i); } var t3 = performance.now();
      ck('info', false, { rows: trs().length, pasteMs: Math.round(t1 - t0), perKeyMs: Math.round((t3 - t2) / 10) });
    },
    // by keyboard: the reply takes the link's place in the table AND its focus, and is read out (its live region was there)
    linkkeys: async function () {
      var a = linkIn('102'), said = []; window.__answer = function () { return Object.assign(ok('Received now'), { wait: 200 }); };
      var live = q('#pnbRsLive'); ck('live', !!live && live.getAttribute('role') === 'status' && live.isConnected, live && live.outerHTML); a.focus(); a.click(); await sleep(40);
      if (live) { new MutationObserver(function () { said.push(live.isConnected ? live.textContent.trim() : '(gone)'); }).observe(live, { childList: true, characterData: true, subtree: true }); }
      await until(function () { return /Received now/.test(acf('102')); }); await sleep(60);
      ck('readOut', said[0] === 'Received now' && live.isConnected, said); ck('focus', rowOf('102').contains(document.activeElement), document.activeElement && document.activeElement.outerHTML.slice(0, 120));
      var box = document.createElement('input'); document.body.appendChild(box); linkIn('103').click(); box.focus(); await until(function () { return /Received now/.test(acf('103')); }); await sleep(60);
      ck('noTheft', document.activeElement === box, document.activeElement && document.activeElement.outerHTML.slice(0, 120));
    },
    // the same row in the table and on a card: one link, whichever copy is clicked while the first is on its way
    linkcopy: async function () {
      var card = function (i) { var d = document.createElement('div'); d.className = 'pnb-card'; d.setAttribute('data-row', i); d.innerHTML = '<a href="#" data-replace="plugins/forms/test_received.php">Mark received</a>'; document.body.appendChild(d); return d; };
      var c = card(1), d = card(2); window.__answer = function () { return Object.assign(ok('Received now'), { wait: 700 }); };
      linkIn('102').click(); q('a', c).click(); await sleep(60);
      ck('busyToo', /Saving/.test(said(c)) && /Saving/.test(acf('102')), [said(c), acf('102')]);
      await until(function () { return /Received now/.test(acf('102')); }, 5000); await sleep(900);
      is('once', [window.__calls.length, acf('102'), txt(c)], [1, 'Received now', 'Received now']);
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
      window.__answer = function (body, n) { return n === 1 ? { drop: true } : ok('Received', { repeat: true }); };
      linkIn('103').click(); await sent(2); await sleep(80); ck('bothSay', /not clear/.test(acf('103')) && /not clear/.test(said(d)), [acf('103'), said(d)]);
      q('a', d).click(); await sent(3); await sleep(80); ck('oneToken', window.__calls[1].body.token === window.__calls[2].body.token, window.__calls.map(function (x) { return x.body.token; }));
      is('settled', [acf('103'), txt(d)], ['Due Received today', 'Received']);
    },
    // links that stand in no row of the live report, and the lookup links as they always were
    linkno: async function () {
      var put = function (h) { var d = document.createElement('div'); d.id = 'zz' + Math.random().toString(36).slice(2); d.innerHTML = h; document.body.appendChild(d); return d; };
      var out = put('<a href="#" data-replace="plugins/forms/test_received.php">Go</a>'); q('a', out).click(); await sleep(30);
      ck('noRow', /works only in a row of the report\u2019s table/.test(said(out)), said(out));
      var cardEl = put('<div class="pnb-card" data-row="1"><a href="#" data-replace="plugins/forms/test_received.php">Mark received</a></div>'); q('a', cardEl).click(); await sent(1);
      ck('card', window.__calls.length === 1 && window.__calls[0].body.row.ID === '102' && txt(cardEl) === 'Saved', [window.__calls[0] && window.__calls[0].body.row, txt(cardEl)]);
      ck('tableToo', acf('102') === 'Saved', acf('102'));
      var pv = put('<div class="pnb-card pnb-card-pv" data-row="1"><a href="#" data-replace="plugins/forms/test_received.php">Go</a></div>'); q('a', pv).click(); await sleep(30);
      ck('pivotCard', /works only in a row/.test(said(pv)), said(pv));
      window._penumbraJournalExploring = true; linkIn('106').click(); await sleep(30); window._penumbraJournalExploring = false;
      ck('notLive', /works only on the report itself, once it is saved/.test(acf('106')), acf('106'));
      ck('oneSent', window.__calls.length === 1);
      linkIn('105').click(); await until(function () { return acf('105') === 'Smith'; });
      is('oldLookup', [window.__gets, acf('105')], [[{ url: 'plugins/old_lookup.php?id=105', type: 'GET' }], 'Smith']);
    },
    // a row added to this view only is in no database
    linkadded: async function () {
      window.PenumbraAddRows.open && 0;
      paste(document.body, 'LAST_NAME\tACF\r\nMine\t@@HTML<a href="#" data-replace="plugins/forms/test_received.php">Mark received</a>\r\n'); await until(ov, 3000); await sleep(100);
      var r = q('#pnbRowsDest input[value="view"]'); if (r) r.click(); await sleep(50); q('#pnbPasteGo').click();
      await until(function () { return !!q('#resultsTable tr.pnb-scratch-row'); }, 8000); await sleep(300);
      var tr = q('#resultsTable tr.pnb-scratch-row'), td = tr.cells[tr.cells.length - 1], a = document.createElement('a');
      a.href = '#'; a.setAttribute('data-replace', 'plugins/forms/test_received.php'); a.textContent = 'Mark received'; td.textContent = ''; td.appendChild(a); a.click(); await sleep(40);
      ck('refused', /You added this row yourself\./.test(said(td)) && window.__calls.length === 0, said(td));
    },
    // the grouped view: the link's own row, not the row at that place in the table
    linkgroup: async function () {
      var a = qa('#groupedResultsContainer [data-replace]').filter(function (x) { return /Baker/.test(x.closest('tr').textContent); })[0];
      ck('there', !!a); if (!a) return;
      a.click(); await sent(1);
      ck('row', window.__calls.length === 1 && window.__calls[0].body.row.ID === '102' && window.__calls[0].body.row.LAST_NAME === 'Baker', window.__calls[0] && window.__calls[0].body.row);
      ck('reply', !qa('#groupedResultsContainer [data-replace]').some(function (x) { return /Baker/.test(x.closest('tr').textContent); }) && qa('.pnb-rs-done').length >= 1);
      var baker = function () { return qa('#groupedResultsContainer .group-content tbody tr').filter(function (t) { return /Baker/.test(t.textContent); })[0]; }, was = baker();
      window.Penumbra.groupByColumn('ANIMAL_CONTACT'); await until(function () { return !!baker() && baker() !== was; }, 6000); await sleep(200);
      ck('redrawn', !!baker() && baker() !== was && /Saved/.test(baker().textContent) && !q('[data-replace]', baker()) && qa('#groupedResultsContainer [data-replace]').length === 4, [baker() !== was, txt(baker()), qa('#groupedResultsContainer [data-replace]').length]);
    },
    // a link anywhere on the report that opens Add rows on a script
    addlink: async function () {
      var put = function (v) { var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-add-rows', v); a.textContent = 'Add'; q('#reportSnippetOutput').appendChild(a); return a; };
      put('visit <B>').click(); await until(ov, 2000); await sleep(30);
      ck('byName', !!ov() && qa('.pnb-rs-what input')[1].checked && txt(qa('.pnb-rs-grid thead th')[2]) === 'FIRST_NAME' && cell(0, 1).classList.contains('is-lookup'));
      key(cell(0, 0), 'Escape'); await sleep(60);
      put('s1').click(); await until(ov, 2000); await sleep(30); ck('byId', qa('.pnb-rs-what input')[0].checked); key(cell(0, 0), 'Escape'); await sleep(60);
      clearToast(); put('Nope').click(); await sleep(40); ck('unknown', /Add rows has no choice called \u201cNope\u201d on this report\. Add it in View Options, Save scripts\./.test(toast()) && !ov(), toast()); clearToast();
      window._penumbraJournalExploring = true; put('s1').click(); await sleep(40); window._penumbraJournalExploring = false;
      ck('notLive', /works only on the report itself/.test(toast()) && !ov(), toast());
      var clean = window.DOMPurify ? window.DOMPurify.sanitize('<a href="#" data-add-rows="New person" onclick="x()">Add</a>', { ADD_ATTR: ['target'] }) : '';
      ck('survivesCleaning', /data-add-rows="New person"/.test(clean) && !/onclick/.test(clean), clean);
    },
    // View Options > Save scripts, an administrator: a script added, named, its columns ticked with a likely way in, saved with the report
    setids: async function () {   // a script taken off and another one put on: a page still open with the old list must not mean the new one
      var had = window._penumbraSaveScripts.map(function (e) { return e.id; }); q('.pnb-rs-set > summary').click(); await sleep(30);
      qa('.pnb-rs-rm').pop().click(); await sleep(30); q('#pnbRsNew').click(); await sleep(30);
      var now = window._penumbraSaveScripts.map(function (e) { return e.id; });
      ck('another', now.length === had.length && had.indexOf(now[now.length - 1]) === -1, [had, now]);
    },
    setadd: async function () {
      var P = function () { return q('#saveScriptsConfig'); };
      ck('there', vis(P()) && P().previousElementSibling.id === 'journalRowConfig' && !q('.pnb-rs-set').open);
      q('.pnb-rs-set > summary').click(); await sleep(30); ck('opens', q('.pnb-rs-set').open);
      q('#pnbRsNew').click(); await sleep(30);
      ck('new', qa('.pnb-rs-ent').length === 1 && q('[data-f="script"]').value === 'occ_person.php' && q('[data-f="label"]').value === 'occ person' && q('[data-f="who"]').value === 'edit' && document.activeElement === q('[data-f="label"]'));
      ck('dirty', window._penumbraSaveScripts.length === 1);
      set(q('[data-f="label"]'), 'New person'); await sleep(20); ck('keepsFocus', document.activeElement === q('[data-f="label"]') || document.activeElement.getAttribute('data-f') === 'label');
      set(q('[data-f="script"]'), 'test_add.php'); await sleep(20);
      ck('colsOpen', q('.pnb-rs-cols').open && qa('.pnb-rs-tick').length === 8, qa('.pnb-rs-tick').length);
      var tick = function (c) { qa('.pnb-rs-tick').filter(function (x) { return x.value === c; })[0].click(); };
      window._pnbRowSaveHost.row(0).set('ACF', '@@HTML<img src="data:,x" onerror="window.__PWN=1">1/2/2026'); tick('ACF'); await sleep(400);
      ck('inert', window.__PWN === undefined && window._penumbraSaveScripts[0].columns[0].as === 'text', window._penumbraSaveScripts[0].columns); tick('ACF');
      ['COMMENTS', 'START_DATE', 'UNIT_ID', 'LAST_NAME', 'ANIMAL_CONTACT'].forEach(tick);
      await sleep(20);
      is('guesses', window._penumbraSaveScripts[0].columns, [{ name: 'LAST_NAME', as: 'text' }, { name: 'UNIT_ID', as: 'field:unit' }, { name: 'START_DATE', as: 'date' }, { name: 'ANIMAL_CONTACT', as: 'yesno' }, { name: 'COMMENTS', as: 'text' }]);
      is('ways', qa('option', q('.pnb-rs-as[data-col="LAST_NAME"]')).map(txt), ['Typed text', 'Date', 'Yes / no', 'Pick list: Unit ID', 'Lookup: Supervisor (sends the ID)', 'Lookup: Referred by (sends the ID)']);
      set(q('.pnb-rs-as[data-col="COMMENTS"]'), 'field:sup'); await sleep(20); ck('as', window._penumbraSaveScripts[0].columns[4].as === 'field:sup');
      set(q('[data-f="who"]'), 'list'); await sleep(30); ck('peopleBox', !!q('[data-f="people"]') && document.activeElement === q('[data-f="who"]'));   // on the list still: the arrow keys go on
      set(q('[data-f="people"]'), 'jdoe, ASmith@ncsu.edu; bad.name'); await sleep(30);
      ck('people', same(window._penumbraSaveScripts[0].people, ['jdoe', 'asmith']) && /^Left out: bad\.name\. Type Unity IDs in small letters, like jdoe2\.$/.test(txt(q('#pnbRsNote'))), [window._penumbraSaveScripts[0].people, txt(q('#pnbRsNote'))]);
      set(q('[data-f="who"]'), 'view'); await sleep(30); ck('peopleGone', !window._penumbraSaveScripts[0].people && !q('[data-f="people"]'));
      var st = window.__T_STATE();
      is('saved', st.viewOptions.saveScripts, [{ id: 's1', use: 'add', label: 'New person', script: 'test_add.php', who: 'view', columns: [{ name: 'LAST_NAME', as: 'text' }, { name: 'UNIT_ID', as: 'field:unit' }, { name: 'START_DATE', as: 'date' }, { name: 'ANIMAL_CONTACT', as: 'yesno' }, { name: 'COMMENTS', as: 'field:sup' }] }]);
      ck('fieldsKeptOut', qa('.pnb-rs-f').filter(function (f) { return f.type === 'text'; }).every(function (f) { return f.getAttribute('data-lpignore') === 'true' && f.hasAttribute('data-1p-ignore'); }), qa('.pnb-rs-f').map(function (f) { return f.outerHTML.slice(0, 120); }));
      ck('hint', /data-add-rows="New person"/.test(txt(q('.pnb-rs-how'))), txt(q('.pnb-rs-how')));
      await open(); ck('notSavedYet', /Save the report first/.test(status()), status()); key(cell(0, 0), 'Escape'); await sleep(60);
      M().saved(st); await open(); ck('savedNow', status() === '', status()); key(cell(0, 0), 'Escape'); await sleep(60);
      q('#pnbRsNew').click(); await sleep(30); ck('second', qa('.pnb-rs-ent').length === 2 && window._penumbraSaveScripts[1].id === 's2' && window._penumbraSaveScripts[1].script === 'occ_person.php');
      set(qa('[data-f="use"]')[1], 'link'); await sleep(30);
      ck('lineLast', qa('.pnb-rs-how').length === 2 && qa('.pnb-rs-how').every(function (h) { return h.lastChild.nodeName === 'CODE'; }), qa('.pnb-rs-how').map(txt));
      ck('linkHint', /data-replace="plugins\/forms\/occ_person\.php"/.test(txt(qa('.pnb-rs-how')[1])) && !window._penumbraSaveScripts[1].columns && qa('.pnb-rs-cols').length === 1, txt(qa('.pnb-rs-how')[1]));
      qa('.pnb-rs-rm')[1].click(); await sleep(30); q('#pnbRsNew').click(); await sleep(30);
      ck('newId', window._penumbraSaveScripts[1].id === 's3', window._penumbraSaveScripts[1].id);
      qa('.pnb-rs-rm')[1].click(); await sleep(20); qa('.pnb-rs-rm')[0].click(); await sleep(20);
      ck('allGone', same(window._penumbraSaveScripts, []) && !window.__T_STATE().viewOptions.saveScripts && /occ person goes when you save the report\. The script itself stays in plugins\/forms\/\.|New person goes when/.test(txt(q('#pnbRsNote'))));
    },
    // a script that says which columns it takes: those are offered, filled in as it says, whatever the report shows
    setown: async function () {
      var E = function () { return window._penumbraSaveScripts[0]; }, box = function (c) { return qa('.pnb-rs-tick').filter(function (x) { return x.value === c; })[0]; };
      var ticks = function () { return qa('.pnb-rs-tick').map(function (x) { return x.value; }); }, tick = function (c) { box(c).click(); }, col = function (c) { return box(c).closest('.pnb-rs-col'); };
      var ways = function (c) { return qa('option', col(c)).map(txt); };
      q('.pnb-rs-set > summary').click(); await sleep(30); q('#pnbRsNew').click(); await sleep(30); if (!q('.pnb-rs-cols').open) q('.pnb-rs-cols > summary').click(); await sleep(20);
      is('offers', ticks(), ['LAST_NAME', 'BORN', 'UNIT_ID', 'OK', 'REMARK']);
      ck('says', /^Columns: 0 of 5 ticked\s*The columns this script takes\. They need not be in the report\./.test(txt(q('.pnb-rs-cols'))), txt(q('.pnb-rs-cols')));
      ck('note', txt(q('.pnb-rs-note', col('BORN'))) === 'tells <i>two</i> people apart' && !q('i', col('BORN')) && qa('.pnb-rs-note').length === 1 && q('.pnb-rs-note').getBoundingClientRect().top >= box('BORN').getBoundingClientRect().bottom - 3, col('BORN').innerHTML);
      tick('BORN'); q('.pnb-rs-note').textContent = 'words that go on and on, so they need a second line of their own'; var nb = q('.pnb-rs-note').getBoundingClientRect(), lb = q('label', col('BORN')).getBoundingClientRect(), kb = q('.pnb-rs-kind', col('BORN')).getBoundingClientRect();
      ck('noteWhole', nb.right <= lb.right + 1 && q('.pnb-rs-note').scrollWidth <= q('.pnb-rs-note').clientWidth && nb.height > 20 && Math.round(kb.width) === 150, [nb.right, lb.right, nb.height, kb.width]);
      tick('BORN'); await sleep(10);
      ['OK', 'UNIT_ID', 'BORN', 'LAST_NAME'].forEach(tick); await sleep(20);
      is('kinds', E().columns, [{ name: 'LAST_NAME', as: 'text' }, { name: 'BORN', as: 'date' }, { name: 'UNIT_ID', as: 'field:unit' }, { name: 'OK', as: 'yesno' }]);
      is('fixed', ['BORN', 'OK', 'LAST_NAME'].map(function (c) { return [txt(q('.pnb-rs-kind', col(c))), qa('select', col(c)).length]; }), [['Date', 0], ['Yes / no', 0], [null, 1]]);
      is('ways', ways('LAST_NAME'), ['Typed text', 'Date', 'Pick list: Unit ID', 'Lookup: Supervisor (sends the ID)', 'Lookup: Referred by (sends the ID)']);
      // another script: what was ticked stays, what both take is filled in as the new one says, the rest is pointed out
      tick('REMARK'); await sleep(10); ck('quiet', !q('.pnb-rs-warn')); set(q('[data-f="script"]'), 'own_b.php'); await sleep(30);
      is('swap', [ticks(), E().columns.map(function (c) { return c.name + ' ' + c.as; })], [['REMARK', 'LAST_NAME', 'BORN', 'UNIT_ID', 'OK'], ['LAST_NAME text', 'BORN date', 'UNIT_ID field:unit', 'OK yesno', 'REMARK date']]);
      ck('warns', txt(q('.pnb-rs-warn')) === 'own_b.php does not take BORN, UNIT_ID, OK: untick them, or no row will be saved.' && /BORN \(not one it takes\)/.test(txt(col('BORN'))), txt(q('.pnb-rs-warn')));
      ['BORN', 'UNIT_ID', 'OK'].forEach(tick); await sleep(20); ck('unwarned', !q('.pnb-rs-warn') && same(ticks(), ['REMARK', 'LAST_NAME']), ticks());
      // the script on the server changed after the report was saved: shown as it is saved, not as it should be
      E().columns.filter(function (c) { return c.name === 'REMARK'; })[0].as = 'text'; M().draw(); await sleep(10);
      is('shifted', [ways('REMARK'), q('select', col('REMARK')).value, q('select', col('REMARK')).classList.contains('is-lost'), /the script wants: Date/.test(txt(col('REMARK')))], [['Typed text', 'Date'], 'text', true, true]);
      set(q('select', col('REMARK')), 'date'); await sleep(20); ck('settled', E().columns.some(function (c) { return c.name === 'REMARK' && c.as === 'date'; }) && !q('select', col('REMARK')) && document.activeElement === box('REMARK'), E().columns);
      set(q('[data-f="script"]'), 'plain.php'); await sleep(30); is('plain', ticks(), ['ID', 'LAST_NAME', 'FIRST_NAME', 'UNIT_ID', 'START_DATE', 'ANIMAL_CONTACT', 'COMMENTS', 'ACF', 'REMARK']);
    },
    // the lookup's note when the journal is off, a pick list that is gone, a column the query dropped
    setwarn: async function () {
      ck('drawnAfterRun', qa('.pnb-rs-tick').length === 8, qa('.pnb-rs-tick').length);
      q('.pnb-rs-set > summary').click(); await sleep(20);
      ck('quiet', !q('.pnb-rs-warn') && !q('.is-lost'));
      window._penumbraSaveScripts[0].columns[0].as = 'field:sup'; window._penumbraSaveScripts[0].columns[1].as = 'field:nothere'; window._penumbraSaveScripts[0].columns.push({ name: 'OLD_COL', as: 'text' });
      M().draw(); ck('journalOn', !q('.pnb-rs-warn'));
      var j = q('#viewOptionJournal'); j.checked = false; q('#saveScriptsConfig').dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); window.jQuery('#saveScriptsConfig').trigger('mouseenter'); await sleep(20);
      ck('journalOff', /finds nothing while the Report Journal option above is off/.test(txt(q('.pnb-rs-warn')) || ''), txt(q('.pnb-rs-warn')));
      ck('lost', q('.pnb-rs-as[data-col="FIRST_NAME"]').classList.contains('is-lost') && /that is gone/.test(txt(q('.pnb-rs-as[data-col="FIRST_NAME"]').selectedOptions[0])));
      ck('oldCol', /OLD_COL \(not in the report now\)/.test(txt(q('#saveScriptsConfig'))));
      var h = window._pnbRowSaveHost, cols0 = h.columns; h.columns = function () { return cols0.call(h).concat('NEW_COL'); };
      window.jQuery('#saveScriptsConfig').trigger('mouseenter'); await sleep(20);
      ck('newColumn', qa('.pnb-rs-tick').some(function (t) { return t.value === 'NEW_COL'; })); h.columns = cols0;
      window.__T_SET('enc', true); M().draw(); ck('sealed', /password-protected report cannot use save scripts/i.test(txt(q('#saveScriptsConfig')))); window.__T_SET('enc', false);
    },
    // an editor who is not an administrator reads the list; their save sends it back as it was
    setread: async function () {
      ck('reads', /New person \(test_add\.php\): add rows, for everyone who can open the report/.test(txt(q('#saveScriptsConfig'))) && /Only an administrator/.test(txt(q('#saveScriptsConfig'))), txt(q('#saveScriptsConfig')));
      ck('noControls', !q('#saveScriptsConfig input, #saveScriptsConfig select, #saveScriptsConfig button'));
      is('kept', window.__T_STATE().viewOptions.saveScripts, window.__STORED.viewOptions.saveScripts);
      var forSave = function (id) { return (window.__T_FORSAVE(id, 'T', { preview: true }).viewOptions || {}).saveScripts; };
      is('sameId', forSave('people'), window.__STORED.viewOptions.saveScripts);
      ck('otherId', !forSave('mycopy'));
      window.penumbra_vars.isGlobalAdmin = true;
      is('adminCopy', forSave('mycopy'), window.__STORED.viewOptions.saveScripts);
    },
    // a report whose journal is still open to edit: the editor's own "Hidden from viewers" marker on the Data card's button
    marker: async function () {
      var cb = q('#viewOptionAddRows'); cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); await sleep(60);
      var b = await card(); ck('scriptForReaders', !!b && !b.classList.contains('pnb-user-hidden'), b && b.className);
      window._penumbraSaveScripts[0].who = 'edit'; cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); await sleep(30); cb.checked = false; cb.dispatchEvent(new Event('change', { bubbles: true })); await sleep(60);
      b = await card(); ck('editorsOnly', !!b && b.classList.contains('pnb-user-hidden'), b && b.className);
    },
    // the list as the server reads it, and the small readers
    twin: async function () {
      var cases = await (await fetch('list_cases.json')).json(), I = M()._internals;
      var bad = cases.filter(function (c) { return !same(I.clean(c['in']), c.out); }).map(function (c) { return [c.name, I.clean(c['in'])]; });
      ck('cases', cases.length > 10 && bad.length === 0, bad);
      var here = location.origin + '/';
      is('addresses', ['plugins/forms/a.php', '/plugins/forms/a.php', './plugins/forms/a.php?x=1', here + 'plugins/forms/a.php#z', 'https://evil.example/plugins/forms/a.php', '//evil.example/plugins/forms/a.php', 'plugins/forms/../a.php', 'plugins/forms/sub/a.php', 'plugins/forms/_save_helper.php', 'plugins/a.php', 'plugins/forms/a.php.txt', '', null].map(function (u) { var r = I.scriptIn(u); return r ? r.script + r.query : null; }),
        ['a.php', 'a.php', 'a.php?x=1', 'a.php', null, null, null, null, null, null, null, null, null]);
      is('kinds', ['text', 'date', 'yesno', 'field:unit', 'field:due', 'field:sup', 'field:gone', 'toggle:x'].map(function (a) { return I.kindOf(a).kind; }), ['text', 'date', 'yesno', 'pick', 'date', 'lookup', 'text', 'yesno']);
      is('guess', ['START_DATE', 'ANIMAL_CONTACT', 'UNIT_ID', 'LAST_NAME', 'BIRTH_DT', 'NOTHING'].map(I.guess), ['date', 'yesno', 'field:unit', 'text', 'date', 'text']);
    },

    // ---- the sweep of 2026-12-24 -----------------------------------------------------------------------------------------
    // a column pasted beside rows that are there: every value stays with its own person, whatever is empty or saved between
    pasteplace: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC\nFour\tD', true); await sleep(30);
      paste(cell(0, 3), '12/1/2026\n\n12/3/2026\n12/4/2026', true); await sleep(30);
      is('gap', col(3), ['2026-12-01', '', '2026-12-03', '2026-12-04']);
      submit(1).click(); await sent(1); paste(cell(0, 5), 'n1\nn2\nn3\nn4', true); await sleep(30);
      is('besideSaved', col(5), ['n1', '', 'n3', 'n4']);
      ck('leftOut', status() === 'Pasted beside 3 rows that were here. 1 row there was sent already: what was pasted on it was left out. Undo', status());
      paste(cell(0, 5), 'm1\n\nm3\n\n', true); await sleep(30); is('over', col(5), ['m1', '', 'm3', 'n4']);
      ck('replaced', /^Pasted beside 2 rows that were here\. 2 cells that had something in them were replaced\. Undo$/.test(status()), status());
      q('#pnbRsUndo').click(); await sleep(30); is('undone', [col(5), col(0), status()], [['n1', '', 'n3', 'n4'], ['One', 'Two', 'Three', 'Four'], 'Undone.']);
      paste(cell(2, 0), 'X\tx\nY\ty\nZ\tz', true); await sleep(30); is('more', [col(0), !!q('#pnbRsUndo')], [['One', 'Two', 'X', 'Y', 'Z'], true]);
      q('#pnbRsUndo').click(); await sleep(30); is('moreUndone', col(0), ['One', 'Two', 'Three', 'Four']);
      paste(cell(0, 5), 'k1\nk2', true); await sleep(20); set(cell(0, 1), 'typed'); await sleep(20); ck('undoGoes', !q('#pnbRsUndo'), status());
      paste(cell(0, 5), 'k3\t\t\n\t\t', true); await sleep(20); ck('emptyPast', !/past the last column/.test(status()), status());
      paste(cell(0, 5), 'k4\tlost', true); await sleep(20); ck('past', /The cells past the last column were left out\./.test(status()), status());
      is('sentOnly', window.__calls.length, 1);
    },
    // new rows: those that are empty are taken, the empty lines of what is pasted are not
    pastenew: async function () {
      await open(); q('#pnbRsAdd').click(); await sleep(20); paste(cell(0, 0), 'A\ta\n\nB\tb\n', true); await sleep(30); is('noGap', [col(0), col(1)], [['A', 'B'], ['a', 'b']]);
      cell(0, 1).focus(); await keys('zz'); ck('halfTyped', /zz/.test(cell(0, 1).value), cell(0, 1).value);   // typed, and not left yet: the browser tells of it as the cell goes
      paste(cell(0, 1), 'P\tBiology', true); await sleep(30); ck('shown', cell(0, 1).value === 'P' && cell(0, 2).value === 'Biology', [cell(0, 1).value, cell(0, 2).value]);
      submit(0).click(); await sent(1); is('sent', [window.__calls[0].body.row.FIRST_NAME, window.__calls[0].body.row.UNIT_ID], ['P', 'Biology']);
    },
    // a text of two lines in a row that is begun is one comment. In an empty row, or as cells, it is a column
    prose: async function () {
      await open(); person(0, ['Adams', 'Ruth']); set(cell(0, 5), 'Said: .'); cell(0, 5).setSelectionRange(6, 6);
      paste(cell(0, 5), 'Line one\r\nLine two\r\n'); await sleep(30);
      is('oneCell', [trs().length, cell(0, 5).value], [1, 'Said: Line one Line two.']);
      ck('said', /^The 2 lines went into this one cell\. To fill a column, copy its cells in Excel or Google Sheets\.$/.test(status()), status());
      submit(0).click(); await sent(1); is('sent', window.__calls[0].body.row.COMMENTS, 'Said: Line one\nLine two.');
      q('#pnbRsAdd').click(); await sleep(20); paste(cell(1, 0), 'Kim\nLee'); await sleep(30); is('column', col(0), ['Adams', 'Kim', 'Lee']);
    },
    // a column copied with its heading fills the empty cells beside the names; a table of other people makes rows of its own
    pasteheads: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB', true); await sleep(20);
      paste(cell(0, 3), 'START_DATE\n12/1/2026\n12/2/2026', true); await sleep(30); is('beside', [col(0), col(3)], [['One', 'Two'], ['2026-12-01', '2026-12-02']]);
      paste(cell(0, 3), 'LAST_NAME\tSTART_DATE\nNew\t12/5/2026', true); await sleep(30); is('others', [col(0), col(3)], [['One', 'Two', 'New'], ['2026-12-01', '2026-12-02', '2026-12-05']]);
      ck('nothingOver', !/replaced/.test(status()), status());
    },
    // "Submit N rows" with somebody back in a row that waits: it is theirs to submit. Gone again: it goes, as it is now
    waitedit: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC\nFour\tD', true); await sleep(30);
      window.__answer = function () { return Object.assign(ok(), { wait: 250 }); };
      go().click(); await sleep(60); set(cell(2, 0), 'Three b'); set(cell(1, 0), 'Tw'); await until(function () { return !!status(); }, 6000); await sleep(40);
      is('order', window.__calls.map(function (c) { return c.body.row.LAST_NAME; }), ['One', 'Three b', 'Four']);
      ck('tally', status() === '3 rows saved. 1 row was left for you to submit, because you were in it.', status());
      ck('stays', document.activeElement === cell(1, 0) && !cell(1, 0).disabled && txt(submit(1)) === 'Submit' && !submit(1).disabled && txt(go()) === 'Submit the row', [txt(end(1)), txt(go())]);
    },
    // nobody can say whether a row was saved, and the server says no more: not sent again with all the others, only by its own
    // button, as a try of its own
    overagain: async function () {
      offline(); await open(); person(0, NEW); q('#pnbRsAdd').click(); person(1, ['Two', 'T']);
      window.__answer = function (b, n) { return n === 0 ? { drop: true } : n === 1 ? no('Nobody can say. Look in the report.', { unknown: true, over: true }) : ok(); };
      submit(0).click(); await sent(1); ck('stillAll', txt(go()) === 'Submit 2 rows', txt(go()));
      submit(0).focus(); submit(0).click(); await sent(2); ck('first', window.__calls[1].body.again === false && window.__calls[1].body.token === window.__calls[0].body.token && /Nobody can say/.test(sayAt(0)), sayAt(0));
      ck('focus', document.activeElement === q('#pnbRsAdd'), document.activeElement && document.activeElement.outerHTML.slice(0, 80));   // not on its button: Enter pressed once more must not send it
      ck('notAll', txt(go()) === 'Submit the row', txt(go())); go().click(); await sent(3); is('theOther', window.__calls[2].body.row.LAST_NAME, 'Two');
      ck('staysSaid', /Nobody can say.* The row stays as you sent it\.$/.test(sayAt(0) || '') && qa('.pnb-rs-in', trs()[0]).every(function (x) { return x.disabled; }), sayAt(0));
      submit(0).click(); await sent(4); is('again', [window.__calls[3].body.again, window.__calls[3].body.token === window.__calls[0].body.token, sayAt(0)], [true, true, 'Saved']);
    },
    // refused before the server could look for the first try (its answer has no "checked"): that one stays not clear, and the same token goes out again
    stillunclear: async function () {
      offline(); var says = [{ drop: true }, no('Not set up on the report any more.'), { status: 404, body: 'nothing here' }, no('Already marked.', { checked: true }), no('Already marked.')], T = function () { return window.__calls.map(function (c) { return c.body.token; }); };
      window.__answer = function (b, n) { return says[n]; };
      linkIn('101').click(); await sent(1); linkIn('101').click(); await sent(2); ck('link', acf('101') === 'Mark received Not set up on the report any more. It is still not clear whether the first try was saved.', acf('101'));
      linkIn('101').click(); await sent(3); ck('gone', /is missing on the server\. .* It is still not clear whether the first try was saved\.$/.test(acf('101')), acf('101')); linkIn('101').click(); await sent(4); linkIn('101').click(); await sent(5); var t = T();
      is('tokens', [t[0] === t[1] && t[1] === t[2] && t[2] === t[3], t[4] === t[3], acf('101')], [true, false, 'Mark received Already marked.']);   // looked for and not found: a new try
      await open(); person(0, NEW); says = says.concat([{ drop: true }, no('Not set up on the report any more.')]); submit(0).click(); await sent(6); submit(0).click(); await sent(7);
      ck('row', /any more\. It is still not clear whether the first try was saved\. The row stays as you sent it\.$/.test(sayAt(0) || ''), sayAt(0)); clearToast(); await cancel(); await until(function () { return /NOT/.test(toast()); }); ck('closing', /NOT CLEAR: 1 row may have been saved\./.test(toast()), toast()); await sleep(900);
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return true; } }); says.push({ status: 403, headers: { 'X-Penumbra-Auth': 'expired' }, body: '{"error":"Access Denied."}' }); await open(); submit(0).click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(60); q('#ssoRefreshLightbox').remove(); await open();
      is('signedOut', sayAt(0), 'Your sign-in has expired. Sign in, then try again to find out whether this was saved. The row stays as you sent it.');
    },
    // closed over a row nobody knows of: the report runs, it may be in there
    unclear: async function () {
      await open(); person(0, NEW); window.__answer = function () { return { body: 'Saved!' }; }; clearToast(); var runs = window.__runs.length;
      submit(0).click(); await sent(1); await cancel(); await until(function () { return window.__runs.length > runs; }, 4000);
      ck('ran', window.__runs.length === runs + 1, window.__runs.length - runs);
      ck('said', /NOT CLEAR: 1 row may have been saved\. Look for it in the report before you submit it again\./.test(toast()), toast());
    },
    // closed with a row on its way, opened again, and then it is refused: the row comes back below what is being typed
    laterefusal: async function () {
      await open(); person(0, NEW); window.__answer = function (b, n) { return n === 0 ? Object.assign(no('Too late.', { column: 'LAST_NAME' }), { wait: 700 }) : ok(); };
      submit(0).click(); await sleep(60); await cancel(); clearToast(); await open(); set(cell(0, 0), 'Second'); cell(0, 1).focus(); var at = cell(0, 1);
      await until(function () { return trs().length === 2; }, 5000); await sleep(60);
      is('back', [col(0), sayAt(1), txt(q('.pnb-grid-n', trs()[1]))], [['Second', 'New'], 'Too late.', '2']); ck('typing', document.activeElement === at && document.contains(at));
      ck('said', /^NOT SAVED: Too late\. The row is back in Add rows\.\u00d7$/.test(toast()), toast());
      ck('count', txt(go()) === 'Submit 2 rows', txt(go()));
      submit(1).click(); await sent(2); is('sameToken', [window.__calls[1].body.token === window.__calls[0].body.token, sayAt(1)], [true, 'Saved']);
    },
    // saved, but somebody has to see to the rest: not a plain "Saved", in the grid, on closing, and at a link
    seeto: async function () {
      var words = 'The person was saved, but maybe not their form. Look them up.'; window.__answer = function () { return ok(words, { look: true }); };
      await open(); person(0, NEW); submit(0).click(); await sent(1);
      ck('grid', sayAt(0) === words && !!q('.pnb-rs-say.is-bad', end(0)) && !submit(0) && cell(0, 0).disabled, end(0).innerHTML);
      clearToast(); go().click(); await until(function () { return /SAVED/.test(toast()); }); ck('closing', toast().indexOf('SAVED: 1 row. ' + words) === 0 && !!q('#action_overlay .pnbt-warn'), toast());
      await sleep(900); clearToast(); linkIn('102').click(); await sent(2); await sleep(60);
      ck('link', acf('102') === words && !!q('.pnb-rs-done.is-look', rowOf('102')) && toast().indexOf('SAVED (102, Baker): ' + words) === 0, [acf('102'), toast()]);
    },
    // several things to say at the end: what was saved, what was not and why
    mixed: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC', true); await sleep(20);
      window.__answer = function (b, n) { return n === 0 ? ok() : Object.assign(no('Two is on file already.'), { wait: 400 }); };
      submit(0).click(); await sent(1); submit(1).click(); await sleep(60); clearToast(); await cancel(); await until(function () { return /^(?!SAVING)/.test(toast()) && /SAVED/.test(toast()); }, 4000);
      ck('said', toast().indexOf('SAVED: 1 row. 1 row was not: Two is on file already. It is kept in Add rows until you leave this page. 1 row was not saved: it is kept in Add rows until you leave this page.') === 0 && !!q('#action_overlay .pnbt-warn'), toast());
      await sleep(900); await open(); is('kept', col(0).sort(), ['Three', 'Two']);
      // twice the same words are two rows, not one of them said twice
      set(cell(0, 0), ''); set(cell(0, 1), ''); set(cell(1, 0), ''); set(cell(1, 1), ''); window.__answer = function () { return ok(); };
      var once = async function () { person(0, NEW); submit(0).click(); await until(function () { return sayAt(0) === 'Saved'; }); clearToast(); go().click(); await until(function () { return /SAVED/.test(toast()); }); return [toast(), !!q('#action_overlay .pnbt-hascount')]; };
      var a = await once(); await sleep(900); await open(); is('newsEachTime', [a, await once()], [['SAVED: 1 row.\u00d7', false], ['SAVED: 1 row.\u00d7', false]]);
    },
    // a second press on the same spot, when the rows may have moved: meant for the first link, not for whoever is there now
    linkdbl: async function () {
      var a = linkIn('101'), b = linkIn('102'); window.__answer = function () { return Object.assign(ok('Received now'), { wait: 60 }); };
      press(a, 1, 300, 300); press(b, 2, 300, 300); await sent(1); is('double', window.__calls.map(function (c) { return c.body.row.ID; }), ['101']);
      press(b, 1, 301, 302); await sleep(60); is('soonAfter', window.__calls.length, 1);
      press(b, 1, 300, 340); await sent(2); is('elsewhere', window.__calls[1].body.row.ID, '102');
      await sleep(1300); press(linkIn('103'), 1, 300, 340); await sent(3); is('later', window.__calls[2].body.row.ID, '103');
      linkIn('106').focus(); linkIn('106').click(); await sent(4); is('keyboard', window.__calls[3].body.row.ID, '106');
      ck('quiet', ['101', '102', '103', '106'].every(function (id) { return /Received now/.test(acf(id)); }), ['101', '102', '103', '106'].map(acf));
    },
    // two presses on a row's x take out one row; a refusal about no column leaves the focus on that row's own button
    griddbl: async function () {
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC', true); await sleep(20);
      press(q('.pnb-rs-del', end(0)), 1, 9, 9); press(q('.pnb-rs-del', end(0)), 2, 9, 9); await sleep(20); is('oneGone', col(0), ['Two', 'Three']);
      window.__answer = function () { return no('The database refused this row.'); };
      submit(1).focus(); submit(1).click(); await sent(1); await sleep(30); ck('ownButton', document.activeElement === submit(1), document.activeElement && document.activeElement.outerHTML.slice(0, 90));
      window.__answer = function () { return ok(); }; submit(1).focus(); submit(1).click(); await sent(2); await sleep(30); ck('thenOpen', document.activeElement === cell(0, 0), document.activeElement && document.activeElement.outerHTML.slice(0, 90));
      press(go(), 2, 9, 9); await sleep(40); is('goOnce', window.__calls.length, 2);
      // while it saves the focus waits at the row's end, not nowhere
      window.__answer = function () { return Object.assign(no('No.'), { wait: 200 }); }; submit(0).focus(); submit(0).click(); await sleep(40); ck('waits', end(0).contains(document.activeElement), document.activeElement && document.activeElement.outerHTML.slice(0, 90)); await sent(3);
    },
    // rows typed earlier, and the script's columns were changed since: they come back under the names they were typed under
    keptcols: async function () {
      await open(); person(0, ['Half', 'Done', 'Biology', '2026-12-01', true, 'Note']); await cancel();
      window._penumbraSaveScripts[0].columns = [{ name: 'Comments', as: 'text' }, { name: 'LAST_NAME', as: 'text' }, { name: 'START_DATE', as: 'text' }, { name: 'UNIT_ID', as: 'date' }];
      M().saved({ viewOptions: { saveScripts: window._penumbraSaveScripts } }); await open();
      is('byName', [0, 1, 2, 3].map(function (c) { return cell(0, c).value; }), ['Note', 'Half', '2026-12-01', '']);
      ck('told', /The row you typed earlier is back\. It has not been saved\. No longer a column here, or no longer of the same kind, so left out: FIRST_NAME, UNIT_ID, ANIMAL_CONTACT\./.test(status()), status()); is('red', q('#pnbPasteStatus').classList.contains('save-error'), true);
      submit(0).click(); await sent(1); is('sent', window.__calls[0].body.row, { Comments: 'Note', LAST_NAME: 'Half', START_DATE: '2026-12-01', UNIT_ID: '' });
    },
    // the dialog opens on the choice whose rows were left, and names another that has some too
    twokept: async function () {
      await open(); pickWay('Visit <b>'); await sleep(20); set(cell(0, 0), 'V'); await cancel(); await open();
      ck('thatOne', qa('.pnb-rs-what input')[1].checked && cell(0, 0).value === 'V' && document.activeElement === cell(0, 0), status());
      pickWay('New person'); await sleep(20); person(0, ['A', 'B']); await cancel(); await open();
      ck('names', qa('.pnb-rs-what input')[0].checked && cell(0, 0).value === 'A' && /Rows you typed earlier are also under Visit <b>\./.test(status()), status());
    },
    // a lookup: walking through its list writes nothing; a search that fails never sends the name as if it were the ID
    lookuparrows: async function () {
      await open(); pickWay('Visit <b>'); await sleep(30); set(cell(0, 0), 'V'); var L = cell(0, 1), items = function () { return qa('.ui-autocomplete li').filter(vis).map(txt); };
      L.focus(); L.value = 'smi'; L.dispatchEvent(new Event('input', { bubbles: true })); await until(function () { return items().length > 0; });
      key(L, 'ArrowDown'); await sleep(30); ck('walks', L.value === 'smi' && items().length > 0, [L.value, items()]);
      key(L, 'Enter'); await sleep(40); ck('picks', L.value === 'Smith, Jo', L.value);
      window.__lookAnswer = function () { return { fail: 500, json: { error: 'The search is not answering.' } }; };
      set(cell(0, 2), 'Smith, Al'); submit(0).click(); await until(function () { return !!sayAt(0); });
      ck('failNotSent', window.__calls.length === 0 && /^UNIT_ID could not be looked up: /.test(sayAt(0)), sayAt(0));
      window.__lookAnswer = null; submit(0).click(); await sent(1); ck('thenSent', window.__calls[0].body.row.FIRST_NAME === '900' && window.__calls[0].body.row.UNIT_ID === 'Smith, Al', window.__calls[0].body.row);
    },
    // ---- the settings
    setpeople: async function () {
      q('.pnb-rs-set > summary').click(); await sleep(20); set(q('[data-f="who"]'), 'list'); await sleep(20);
      ck('nobody', /Nobody is named yet: until then only the report\u2019s editors can use it\./.test(txt(q('.pnb-rs-ent .pnb-rs-hints'))), txt(q('.pnb-rs-ent .pnb-rs-hints')));
      set(q('[data-f="people"]'), '"Doe, Jo" <JDoe@ncsu.edu>; asmith@NCSU.edu, Jane DOE kim2'); await sleep(20);
      is('read', [window._penumbraSaveScripts[0].people, q('[data-f="people"]').value], [['jdoe', 'asmith', 'kim2'], 'jdoe, asmith, kim2']);
      ck('told', txt(q('#pnbRsNote')) === 'Left out: Jane, DOE. Type Unity IDs in small letters, like jdoe2.' && !txt(q('.pnb-rs-ent .pnb-rs-hints')), [txt(q('#pnbRsNote')), txt(q('.pnb-rs-ent .pnb-rs-hints'))]);
      set(q('[data-f="who"]'), 'edit'); await sleep(20); set(q('[data-f="who"]'), 'list'); await sleep(20); is('wayBack', window._penumbraSaveScripts[0].people, ['jdoe', 'asmith', 'kim2']);
      var had = JSON.stringify(window._penumbraSaveScripts[0].columns); set(q('[data-f="use"]'), 'link'); await sleep(20); ck('asLink', !window._penumbraSaveScripts[0].columns); set(q('[data-f="use"]'), 'add'); await sleep(20);
      ck('ticksBack', JSON.stringify(window._penumbraSaveScripts[0].columns) === had, window._penumbraSaveScripts[0].columns);
    },
    // a name typed and then left by a click: the panel is not drawn anew under that click, and says the new name everywhere
    setname: async function () {
      q('.pnb-rs-set > summary').click(); await sleep(20); q('.pnb-rs-cols > summary').click(); await sleep(20);
      var tick = qa('.pnb-rs-tick')[6], name = q('[data-f="label"]'), ent = q('.pnb-rs-ent'); set(name, 'New  "enrollee" '); await sleep(20);
      ck('stands', document.contains(tick) && document.contains(name) && q('.pnb-rs-ent') === ent); tick.click(); await sleep(20); ck('firstClick', window._penumbraSaveScripts[0].columns.length === 5, window._penumbraSaveScripts[0].columns.length);
      ck('how', /data-add-rows="New &quot;enrollee&quot;"/.test(txt(q('.pnb-rs-how code'))) && txt(q('.pnb-rs-ent legend')) === 'New "enrollee"', [txt(q('.pnb-rs-how code')), txt(q('.pnb-rs-ent legend'))]);
      set(q('[data-f="label"]'), ''); await sleep(20); is('neverNone', [q('[data-f="label"]').value, window._penumbraSaveScripts[0].label], ['test add', 'test add']);
      set(q('[data-f="script"]'), 'occ_person.php'); await sleep(20); is('follows', q('[data-f="label"]').value, 'occ person');
      set(q('[data-f="label"]'), 'Mine'); set(q('[data-f="script"]'), 'test_add.php'); await sleep(20); is('typedStays', q('[data-f="label"]').value, 'Mine');
      ck('foot', txt(q('#pnbRsFoot')) === 'Not in use yet: save the report.', txt(q('#pnbRsFoot')));
    },
    // what is wrong with an entry is said at it
    sethints: async function () {
      q('.pnb-rs-set > summary').click(); await sleep(20); var h = function (i) { return txt(qa('.pnb-rs-ent .pnb-rs-hints')[i]); }, S = window._penumbraSaveScripts;
      ck('quiet', h(0) === '' && h(1) === '', [h(0), h(1)]);
      S.push({ id: 's9', use: 'add', label: 'new PERSON', script: 'occ_person.php', who: 'edit', columns: [] }); window.penumbra_vars.saveScriptUnread = { 'occ_person.php': ['@column BORN birthday'] }; M().draw();
      ck('twins', /Another script here is called \u201cNew person\u201d too\./.test(h(0)) && /called \u201cnew PERSON\u201d too/.test(h(2)), [h(0), h(2)]);
      ck('unread', /occ_person\.php has a line that cannot be read, so a column is missing here: @column BORN birthday\. After the name it has to say text, date or yesno\./.test(h(2)), h(2));
      ck('noColumn', /Tick at least one column\. Until then nobody is offered this script\./.test(h(2)), h(2));
      ck('sample', txt(qa('.pnb-rs-how code')[0]) === 'web(<a href="#" data-add-rows="New person">Add</a>)' && txt(qa('.pnb-rs-how code')[1]) === '\'@@HTML<a href="#" data-replace="plugins/forms/test_received.php">Mark received</a>\' AS ACTION', qa('.pnb-rs-how code').map(txt));
      while (S.length < 10) { S.push({ id: 's' + (20 + S.length), use: 'link', label: 'L' + S.length, script: 'test_received.php', who: 'edit', columns: [] }); } M().draw(); ck('ten', q('#pnbRsNew').disabled && /A report can have 10 save scripts\./.test(txt(q('#saveScriptsConfig'))), txt(q('#saveScriptsConfig')).slice(-300));
    },
    // the Save dialog's password box: what it takes from the report is said there
    sealnote: async function () {
      var d = document.createElement('div'); d.id = 'passwordInputContainer'; document.body.appendChild(d); M().sealNote(true); is('said', txt(q('#pnbRsSeal')), 'Its 2 save scripts cannot be used while it has a password.');
      M().sealNote(true); is('once', qa('#pnbRsSeal').length, 1); M().sealNote(false); ck('gone', !q('#pnbRsSeal')); window._penumbraSaveScripts = []; M().sealNote(true); ck('none', !q('#pnbRsSeal'));
    },
    // ---- with the rest of the page
    // rows for this view, added after a script saved one from the same dialog: that one run asks the database, and has both
    viewask: async function () {
      await open(); person(0, NEW); submit(0).click(); await sent(1); var runs = window.__runs.length;
      window.__queryResponse.data.push({ ID: '107', LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: 'Y', COMMENTS: 'Note', ACF: null });
      pickWay('Rows for this view, or an import'); await sleep(30); set(qa('#pnbRowsGrid .pnb-grid-in')[1], 'Only here'); await sleep(350); q('#pnbPasteGo').click();
      await until(function () { return qa('#resultsTable tr.pnb-scratch-row').length === 1 && !!rowOf('107'); }, 8000); await sleep(300);
      is('both', [!!rowOf('107'), qa('#resultsTable tr.pnb-scratch-row').length, window.__runs.length - runs], [true, 1, 1]);
    },
    // Quick actions' "Add rows" over the open dialog: what is typed there stays
    openagain: async function () {
      await open(); person(0, ['Half', 'Done']); var o = ov(); window.PenumbraAddRows.open(); await sleep(150); ck('stays', ov() === o && cell(0, 0).value === 'Half' && qa('#pnbPasteOverlay').length === 1);
    },
    // an editor has another query on the page: it would run that one, so it does not, and says what to do
    editedquery: async function () {
      await open(); person(0, NEW); submit(0).click(); await sent(1); q('.CodeMirror').CodeMirror.setValue('SELECT 1 FROM DUAL'); var runs = window.__runs.length; clearToast(); go().click(); await sleep(900);
      is('noRun', window.__runs.length, runs); ck('said', /SAVED: 1 row\. Run the report to see what was saved\./.test(toast()), toast());
    },
    // a link that a rewrite() rule puts in the cells: used once, it does not come back with the next pass of the rules
    rewrite: async function () {
      var c = function (id) { return qa('td', rowOf(id)).filter(function (t) { return /Tick off|Received now/.test(txt(t)); })[0]; }; await until(function () { return !!c('101'); }, 4000);
      ck('there', !!c('101') && !!q('[data-replace]', c('101')), rowOf('101') && rowOf('101').innerHTML); if (!c('101')) return;
      window.__answer = function () { return ok('Received now'); }; q('[data-replace]', c('101')).click(); await sent(1); is('row', window.__calls[0].body.row.ID, '101');
      for (var i = 0; i < 2; i++) { window.jQuery('#resultsTable th').filter(function () { return /LAST_NAME/i.test(this.textContent); }).first().trigger('click'); await sleep(500); }
      is('answered', [txt(c('101')), !!q('[data-replace]', c('101')), !!q('[data-replace]', c('102'))], ['Received now', false, true]);
    },
    // a table saved out of an explored one is another report: without the scripts of the first, unless an administrator set them there
    exploresave: async function () {
      var forSave = function (id) { return ((window.__T_FORSAVE(id, 'T', { preview: true }) || {}).viewOptions || {}).saveScripts || null; }, own = JSON.stringify(window.__STORED.viewOptions.saveScripts);
      window._penumbraJournalExploring = true; is('without', forSave('newone'), null); ck('overItself', JSON.stringify(forSave('people')) === own, forSave('people'));
      window._penumbraSaveScripts[0].label = 'Another'; M().draw(); ck('setThere', (forSave('newone') || []).length === 2, forSave('newone')); window._penumbraJournalExploring = false;
      // saved as the new one, the page is that report, without them; saved back over the first after that, the first keeps its own
      window._pnbJournalForeign = true; window._pnbJournalBootId = 'people'; window._penumbraSaveScripts = []; M().saved({}); ck('backOver', JSON.stringify(forSave('people')) === own && forSave('newone') === null, [forSave('people'), forSave('newone')]);
      // all of them taken off here, and saved over the first: it has none then
      M().saved(window.__STORED); q('.pnb-rs-rm', q('#saveScriptsConfig')).click(); q('.pnb-rs-rm', q('#saveScriptsConfig')).click(); is('takenOff', [window._penumbraSaveScripts, forSave('people')], [[], null]);
    },
    // a file made of the page has no button that opens a dialog
    exportlink: async function () {
      var d = document.createElement('div'); d.innerHTML = '<p>Hello <a href="#" data-add-rows="New person">Add a person</a></p>'; document.body.appendChild(d); var f = window.__T_CLONE;
      var out = f ? f(window.jQuery(d)) : null, t = !out ? null : typeof out === 'string' ? out : (out.text ? out.text() : out.textContent); is('gone', [/Hello/.test(t || ''), /Add a person/.test(t || '')], [true, false]);
    },

    // ---- the parts of it in other files
    // the dialog's own grid: a column pasted by place keeps an empty cell, so nobody gets the next one's value
    gridgap: async function () {
      await open(); pickWay('Rows for this view, or an import'); await sleep(40); var at = function () { return qa('#pnbRowsGrid tbody tr').map(function (t) { return qa('.pnb-grid-in', t)[1].value; }); };
      paste(qa('#pnbRowsGrid tbody tr')[0].querySelectorAll('.pnb-grid-in')[1], 'Ada\r\n\r\nGrace\r\n'); await sleep(400);
      is('gap', at().slice(0, 3), ['Ada', '', 'Grace']);
      // its blank lines are not rows there is no room for
      qa('#pnbRowsGrid tbody tr').forEach(function (t) { qa('.pnb-grid-in', t).forEach(function (i) { i.value = ''; }); }); var names150 = []; for (var k = 1; k <= 150; k++) names150.push('N' + k);
      paste(qa('#pnbRowsGrid tbody tr')[0].querySelectorAll('.pnb-grid-in')[1], names150.join('\r\n\r\n')); await sleep(500); is('blankLines', [at().filter(Boolean).length, at()[149], /left out/.test(txt(ov()))], [150, 'N150', false]);
      paste(qa('#pnbRowsGrid tbody tr')[100].querySelectorAll('.pnb-grid-in')[1], names150.slice(0, 101).join('\r\n')); await sleep(500); ck('oneOver', /The grid holds 200 rows: 1 was left out\./.test(txt(ov())), status());
    },
    // saved with a password by its owner: the list goes beside the sealed text; what the server kept instead of it is what the page has then
    sealsave: async function () {
      var L = q('#saveStateLightbox'); L.style.display = 'block'; if (!q('#passwordInputContainer')) { var d = document.createElement('div'); d.id = 'passwordInputContainer'; L.appendChild(d); }
      q('#serverSaveIdInput').value = 'people'; q('#enableReportPassword').click(); await sleep(60); is('says', txt(q('#pnbRsSeal')), 'Its 2 save scripts cannot be used while it has a password.');
      window._penumbraJournalFields = []; q('#serverSavePassword').value = 'pw-1'; q('#serverSavePasswordConfirm').value = 'pw-1'; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0; }, 9000); await sleep(300);
      var st = JSON.parse((window.__saves[0] || {}).state_data || '{}'), own = window.__STORED.viewOptions.saveScripts;
      is('beside', [st.encrypted, (st.save_scripts || []).map(function (e) { return e.label; }), /saveScripts|test_add/.test(st.content || 'saveScripts')], [true, own.map(function (e) { return e.label; }), false]);
      await sleep(200); is('offered', M().choices().length, 0);
    },
    savetold: async function () {
      var kept = [{ id: 's7', use: 'add', label: 'As stored', script: 'test_add.php', who: 'view', columns: [{ name: 'LAST_NAME', as: 'text' }] }];
      window.__SAVE_ANSWER = function (b) { return { ok: true, json: { success: true, new_id: b.short_id, numeric_id: 7, is_new: false, updated_at: '2026-10-09 11:00:00.000000', save_scripts: kept } }; };
      q('#serverSaveIdInput').value = 'people'; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0; }, 6000); await sleep(400);
      is('taken', window._penumbraSaveScripts, kept); ck('inUse', M().edited() === false && M().choices().length === 1 && M().choices()[0].label === 'As stored', M().choices()); ck('noFlag', window.__saves[0].keep_save_scripts === undefined, window.__saves[0].keep_save_scripts);
      // ...and with the feature switched off (js/penumbra_rowsave.off): the next save sends the page's list
      var P = window.PenumbraRowSave; window.PenumbraRowSave = undefined; window._penumbraSaveScripts = [{ id: 's1', use: 'add', label: 'Another report\'s', script: 'test_add.php', who: 'view', columns: [] }];
      q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 1; }, 6000); await sleep(400); window.PenumbraRowSave = P; is('offToo', window._penumbraSaveScripts, kept);
    },
    // refused after the dialog was closed and opened again: the row is back below the empty one the cursor is in. A list pasted there goes round it. It
    // took that row, and the next person had this one's date and comment
    pastebelow: async function () {
      window.__answer = function (b, n) { return n === 0 ? Object.assign(no('OCC has no unit called Chemstry.', { column: 'UNIT_ID' }), { wait: 500 }) : ok(); };
      await open(); person(0, ['Moore', 'Ann', undefined, '3/4/1990', undefined, 'Needs a fit test']); submit(0).click(); await sleep(60); await cancel(); await open();
      await until(function () { return trs().length === 2; }, 5000); await sleep(60); is('back', [col(0), document.activeElement === cell(0, 0)], [['', 'Moore'], true]);
      paste(document.activeElement, 'Nolan\tBea\r\nOdell\tCy', true); await sleep(50);
      is('leftAlone', [col(0), col(1), col(3), col(5), status()], [['Nolan', 'Moore', 'Odell'], ['Bea', 'Ann', 'Cy'], ['', '1990-03-04', ''], ['', 'Needs a fit test', ''], '2 rows pasted. Undo']);
      paste(cell(0, 0), 'Nola\tBe\r\nMoor\tAnna', true); await sleep(50); is('over', [col(0), col(1), col(5)], [['Nola', 'Moor', 'Odell'], ['Be', 'Anna', 'Cy'], ['', 'Needs a fit test', '']]);   // pasted on a row that is begun, a list replaces what is there
    },
    // a row taken off while others are on their way: Undo puts it back, and leaves the others as they are by then, with what the server said of them
    // the answer is there before the browser has drawn once: the focus is still in the cell the row was shut with
    quickno: async function () {
      await open(); person(0, ['Adams', '', 'Biology', '2026-12-01']); $('#pnbRsAdd').trigger('click'); await sleep(20);
      var own = $.ajax, say = JSON.stringify({ status: 'error', message: 'First name is needed.', column: 'FIRST_NAME' });
      $.ajax = function (o) { return /plugins\/forms\//.test((o || {}).url) ? $.Deferred().resolve(say).promise() : own.apply(this, arguments); };
      cell(0, 3).focus(); submit(0).click(); await sleep(30); ck('toTheCell', document.activeElement === cell(0, 1), (document.activeElement || {}).outerHTML);
      cell(1, 0).focus(); submit(0).click(); await sleep(30); ck('notFromAnother', document.activeElement === cell(1, 0), (document.activeElement || {}).outerHTML);
      $.ajax = own;
    },
    undotell: async function () {
      window.__answer = function (b, n) { return n === 0 ? Object.assign(ok(), { wait: 400 }) : n === 1 ? no('First name is needed.', { column: 'FIRST_NAME' }) : ok(); };
      await open(); paste(cell(0, 0), 'One\tA\nTwo\tB\nThree\tC\nFour\tD', true); await sleep(20); go().click(); await sleep(60); q('.pnb-rs-del', end(3)).click(); await sleep(20); is('off', status(), 'Row 4 was removed. Undo');
      await sent(3); await sleep(40); q('#pnbRsUndo').click(); await sleep(40);
      is('reasonStays', [col(0), sayAt(0), sayAt(1), cell(1, 1).getAttribute('aria-invalid'), sayAt(2), sayAt(3)], [['One', 'Two', 'Three', 'Four'], 'Saved', 'First name is needed.', 'true', 'Saved', null]);
    },
    // nobody knows whether it was saved, and it is taken off: said there, and when the dialog closes, and the report runs, for it may be in it
    lostx: async function () {
      window.__answer = function () { return no('The database stopped answering, so it is not clear whether this was saved.', { unknown: true }); };
      await open(); person(0, NEW); submit(0).click(); await sent(1); await sleep(30); var runs = window.__runs.length; clearToast();
      q('.pnb-rs-del', end(0)).click(); await sleep(20); is('line', status(), 'Row 1 was removed. It may have been saved: look for it in the report. Undo');
      await cancel(); await sleep(60); ck('said', /^NOT CLEAR: 1 row you removed may have been saved\. Look for it in the report\.\u00d7/.test(toast()), toast()); await until(function () { return window.__runs.length > runs; }, 4000); is('runs', window.__runs.length - runs, 1);
      await sleep(700); await open(); person(0, NEW); submit(0).click(); await sent(2); await sleep(30); q('.pnb-rs-del', end(0)).click(); await sleep(20); q('#pnbRsUndo').click(); await sleep(20); clearToast(); await cancel(); await sleep(60);
      ck('undone', /^NOT CLEAR: 1 row may have been saved\. Look for it in the report before you submit it again\.\u00d7/.test(toast()), toast());
    },
    // ...and rows for this view added from the same dialog: that run asks the database, for the row may be there
    viewmaybe: async function () {
      window.__answer = function () { return no('The database stopped answering, so it is not clear whether this was saved.', { unknown: true }); };
      await open(); person(0, NEW); submit(0).click(); await sent(1); var runs = window.__runs.length;
      window.__queryResponse.data.push({ ID: '107', LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: 'Y', COMMENTS: 'Note', ACF: null });
      pickWay('Rows for this view, or an import'); await sleep(30); set(qa('#pnbRowsGrid .pnb-grid-in')[1], 'Only here'); await sleep(350); q('#pnbPasteGo').click();
      await until(function () { return qa('#resultsTable tr.pnb-scratch-row').length === 1 && !!rowOf('107'); }, 8000); await sleep(300);
      is('both', [!!rowOf('107'), qa('#resultsTable tr.pnb-scratch-row').length, window.__runs.length - runs], [true, 1, 1]);
    },
    // a report with a password, sealed by a page from before an administrator changed the scripts: what stands beside its text counts, not what was
    // sealed in. An administrator's save stores the list the page has, so taking the password off would have put the old one back
    unsealold: async function () { await unseal(['s1', 's2', 's9']); },
    unsealnone: async function () { await unseal([]); },
    // an administrator took the scripts off; the editor's page still had them: a conflict, "Save anyway". Nothing was copied, and they are told what became of them
    editor_saveanyway: async function () {
      window.__SAVE_ANSWER = function (b) {
        return b.force || b.short_id !== 'people' ? { ok: true, json: { success: true, new_id: b.short_id, numeric_id: 7, is_new: b.short_id !== 'people', updated_at: '2026-10-09 12:00:00.000000', save_scripts: [] } }
          : { ok: false, status: 409, json: { success: false, conflict: true, message: 'Saved since', updated_by_name: 'Somebody Else', updated_when: '2:15 PM', updated_action: 'UPDATE' } };
      };
      var had = JSON.parse(JSON.stringify(window._penumbraSaveScripts));
      q('#serverSaveIdInput').value = 'people'; q('#serverSaveOverwriteCheckbox').checked = true; q('#saveStateLightbox').style.display = 'block';
      q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 0 && !!q('.pnb-save-conflict-force'); }, 6000); clearToast();
      q('.pnb-save-conflict-force').click(); await until(function () { return window.__saves.length > 1; }, 6000); await sleep(500);
      ck('said', /saved\. \(Overwritten\) An administrator has taken its save scripts off\./.test(toast()), toast()); is('gone', window._penumbraSaveScripts, []);
      window._penumbraSaveScripts = had; clearToast(); q('#serverSaveIdInput').value = 'mycopy'; q('#serverSaveOverwriteCheckbox').checked = false; q('#saveStateLightbox').style.display = 'block';
      q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > 2; }, 6000); await sleep(500);
      ck('copySaid', /Its save scripts were not copied: only an administrator can add them\./.test(toast()), toast());
    },
    // View Options on a page with no report yet: nothing there waits to be saved
    blank: async function () {
      is('quiet', [txt(q('#saveScriptsConfig .pnb-rs-count')), txt(q('#pnbRsFoot'))], ['none', '']); ck('notEdited', M().edited() === false);
    },
    // somebody's ?state= link names save scripts: the page does not take them, so no administrator saves them unseen
    statelink: async function () {
      is('notTaken', [window._penumbraSaveScripts, M().choices().length, (window.__T_STATE().viewOptions || {}).saveScripts || null], [[], 0, null]);
      // saved over a report, that one keeps its own: nobody saw them here
      var own = [{ id: 's3', use: 'add', label: 'Its own', script: 'test_add.php', who: 'view', columns: [{ name: 'LAST_NAME', as: 'text' }] }]; window.__SAVE_ANSWER = function (b) { return { ok: true, json: { success: true, new_id: b.short_id, numeric_id: 7, is_new: false, updated_at: '2026-10-09 11:00:00.000000', save_scripts: b.keep_save_scripts ? own : null } }; };
      var save = async function (id, over, n) { q('#serverSaveIdInput').value = id; q('#serverSaveOverwriteCheckbox').checked = over; q('#confirmServerSaveBtn').click(); await until(function () { return window.__saves.length > n; }, 6000); await sleep(400); return window.__saves[n] || {}; };
      var b = await save('people', true, 0); is('keepsOwn', [b.keep_save_scripts, window._penumbraSaveScripts], [true, own]);
      b = await save('people', true, 1); is('onceOnly', [b.keep_save_scripts, (JSON.parse(b.state_data).viewOptions || {}).saveScripts], [undefined, own]);
      // set by an administrator on such a page: those are the ones they want
      window._pnbRowSaveUnread = true; window._penumbraSaveScripts[0].label = 'Another'; b = await save('people', true, 2); ck('unlessSetHere', b.keep_save_scripts === undefined, b.keep_save_scripts);
    },
    // a dashboard has no main.js: such a link would do nothing there, so its cell shows the words. On a report's own page it stays one
    tilecell: async function () {
      await script('penumbra_tiles.js'); var T1 = window.PenumbraTiles, c = '@@HTML<b>Due</b> <a href="#" data-replace="plugins/forms/x.php">Mark <i>received</i></a> <a href="#" class="pill" style="color:red" title="Look up" data-replace="plugins/y.php"><img src="data:," alt=""></a> <a href="#" data-add-rows="New person">Add</a> <a href="https://x.test/">Site</a>';
      var h = window._pnbRowSaveHost, here = T1.cellSpecialHtml(c); window._pnbRowSaveHost = undefined; var there = T1.cellSpecialHtml(c); window._pnbRowSaveHost = h;
      is('words', there, '<b>Due</b> <span>Mark <i>received</i></span> <span class="pill" style="color:red" title="Look up"><img src="data:," alt=""></span> <span>Add</span> <a href="https://x.test/">Site</a>'); ck('linkHere', /data-replace="plugins\/forms\/x\.php"/.test(here), here);
    },
    // ...and a report a dashboard frames is not reloaded under somebody who is typing in it
    dashtyping: async function () {
      await script('dash_piece.js'); var m = document.createElement('div'), done = []; m.id = 'dashMain'; document.body.appendChild(m);
      m.innerHTML = ['a', 'b', 'c', 'd'].map(function (i) { return '<div class="dash-tile" data-tile-id="' + i + '"><iframe class="dash-embed" srcdoc="<body><input id=n value=Ada><input id=e><input type=checkbox id=k><select id=l><option>a</option></select><textarea id=t>note</textarea><button id=b>x</button></body>"></iframe></div>'; }).join('') + '<div class="dash-tile" data-tile-id="e">no frame</div>';
      var fr = function (i) { return q('[data-tile-id="' + i + '"] iframe', m); }; await until(function () { return ['a', 'b', 'c', 'd'].every(function (i) { var x = fr(i).contentDocument; return x && x.getElementById('n'); }); });
      var tick = window.__dashTick({ refreshSeconds: 30, tiles: ['a', 'b', 'c', 'd', 'e'].map(function (i) { return { id: i, type: 'embed', show: 'chart' }; }) }, done);
      var o = fr('b').contentDocument.createElement('div'); o.id = 'pnbPasteOverlay'; fr('b').contentDocument.body.appendChild(o);   // Add rows is open in b
      fr('a').focus(); fr('a').contentDocument.getElementById('n').focus(); await sleep(30); tick(); is('typing', done, ['c', 'd', 'e']);
      var at = async function (id) { done.length = 0; fr('c').focus(); fr('c').contentDocument.getElementById(id).focus(); await sleep(30); tick(); return done.indexOf('c') !== -1; };
      is('onlyClicked', [await at('b'), done.indexOf('a') !== -1, await at('k'), await at('l'), await at('e')], [true, true, true, true, true]); is('text', [await at('t'), await at('n')], [false, false]);
      // ...for ten minutes after the last change, then it refreshes: somebody may have left it like that
      var real = Date.now, ahead = 0; Date.now = function () { return real() + ahead; }; try {
        await at('t'); ahead = 540000; var nine = await at('t'); fr('c').contentDocument.getElementById('t').value = 'note 2'; ahead = 660000; var changed = await at('t'), rows = done.indexOf('b') !== -1; ahead = 1320000; is('notForever', [nine, changed, rows, await at('t')], [false, false, true, true]);
        // rows for a save script are not left at all, however long: the browser would ask, and the whole dashboard wait
        var w = fr('d').contentWindow, waits = true; w.PenumbraRowSave = { asks: function () { return waits; } }; ahead = 9000000; await at('t'); var held = done.indexOf('d') === -1; waits = false; await at('t'); is('rowsHold', [held, done.indexOf('d') !== -1], [true, true]);
      } finally { Date.now = real; } m.remove();
    },
    // Bulk settings: the same password, put on many reports at once
    bulkseal: async function () {
      await script('penumbra_bulkset.js'); var C = window.PenumbraBulkSet.core, r = function (st) { return { short_id: 'x', title: 'X', updated_at: 'u', authorized: 'public', tags: [], encrypted: false, snaps: 0, state_data: JSON.stringify(st) }; };
      var ctx = { spec: { password: { mode: 'add', value: 'pw' } }, currentPassword: '', scan: { snaps: true, tasks: true } }, two = { query: 'SELECT 1', viewOptions: { saveScripts: window.__STORED.viewOptions.saveScripts } };
      var p = await C.planReport(r(two), ctx), none = await C.planReport(r({ query: 'SELECT 1', viewOptions: {} }), ctx);
      ck('warns', p.status === 'update' && p.warnings.some(function (w) { return w === 'its 2 save scripts cannot be used while it has a password'; }) && !none.warnings.some(function (w) { return /save script/.test(w); }), [p.status, p.reason, p.warnings, none.warnings]);
      if (p.status !== 'update') return; var w1 = JSON.parse((await C.buildPayload(p, 'b')).state_data), w2 = JSON.parse((await C.buildPayload(none, 'b')).state_data);
      is('beside', [w1.encrypted, w1.save_scripts, 'save_scripts' in w2], [true, two.viewOptions.saveScripts, false]);
      // opened again: the two were sealed in, and an administrator has one other script there by now, or none. What stands beside the text counts
      var now = [{ id: 's9', use: 'add', label: 'Added at noon', script: 'test_add.php', who: 'view', columns: [] }], text = await C.encryptState('pw', JSON.stringify(two));
      var again = async function (beside, pw) {
        var w = { encrypted: true, content: text, access_salt: 'a', access_check: 'b' }; if (beside) w.save_scripts = beside; var rr = r(w); rr.encrypted = true;
        var pl = await C.planReport(rr, { spec: { password: pw }, currentPassword: 'pw', scan: { snaps: true, tasks: true } }); return pl.status === 'update' ? JSON.parse((await C.buildPayload(pl, 'b')).state_data) : [pl.status, pl.reason];
      };
      var off = await again(now, { mode: 'remove' }), offNone = await again(null, { mode: 'remove' }), other = await again(now, { mode: 'change', value: 'pw2' });
      is('opened', [(off.viewOptions || {}).saveScripts, (offNone.viewOptions || {}).saveScripts === undefined, other.save_scripts], [now, true, now]);
    },
    // Quick actions: what Add rows does here, and no "hidden from viewers" on it while they have a script of theirs
    quickadd: async function () {
      await script('penumbra_palette.js'); var P = window.PenumbraPalette; q('#viewOptionAddRows').checked = false; q('#viewOptionAddRows').dispatchEvent(new Event('change', { bubbles: true })); await sleep(60);
      var row = async function () { P.open('add rows'); await sleep(250); var x = q('.pnb-pal-it[data-id="addrows"]'), a = x ? [txt(q('.pnb-pal-sub', x)), x.classList.contains('pnb-user-hidden')] : null; P.close(); await sleep(60); return a; };
      is('line', await row(), ['submit a new record (New person), or paste cells into this view', false]);
      window._penumbraSaveScripts[0].who = 'edit'; is('marked', (await row() || [])[1], true);
      window._penumbraSaveScripts = []; is('without', await row(), ['paste cells or drop a file: a new import, the end of one, or this view only', true]);
    },

    // ---- pictures (--shots DIR)
    shotform: async function () { await shotForm('form-light'); },
    shotdark: async function () { await shotForm('form-dark'); await shotSet('settings-dark'); await shotLink('link-dark'); },
    shotset: async function () { await shotSet('settings-light'); await shotLink('link-light'); },
    shotstates: async function () { await shotStates('states-light'); await shotNarrow('narrow-light'); },
    shotdarkstates: async function () { await shotStates('states-dark'); await shotNarrow('narrow-dark'); },

    // ---- end to end (--e2e PHP_DIR): the page, the real scripts, a database
    e2e: async function () {
      ck('loaded', !!rowOf('101') && !!rowOf('103') && !rowOf('104'));
      await open(); person(0, ['', 'Real', 'Biology', '2026-12-24', true, 'Tom & "Jo" <x>']); submit(0).click(); await sent(1);
      ck('scriptSaysNo', sayAt(0) === 'Last name is needed.' && document.activeElement === cell(0, 0), sayAt(0));
      set(cell(0, 0), "D'Arcy"); submit(0).click(); await sent(2);
      ck('saves', sayAt(0) === 'Saved' && !submit(0), sayAt(0));
      go().click(); await until(function () { return !!rowOf('104'); }, 8000);
      is('realRow', rowOf('104') ? Array.prototype.map.call(rowOf('104').cells, txt).slice(-8) : null, ['104', "D'Arcy", 'Real', 'Biology', '2026-12-24', 'Y', 'Tom & "Jo" <x>', 'Mark received']);
      linkIn('104').click(); await sent(3);
      ck('link', /^Received \d\d\/\d\d\/\d{4}$/.test(acf('104')) && !linkIn('104'), acf('104'));
      var said = acf('104'); window.jQuery('#executeQuery').trigger('click'); await sleep(900);
      ck('afterRun', acf('104') === said && !!linkIn('101'), acf('104'));
      // a page left open: someone else marked 102 meanwhile
      var L = linkIn('102'), r = await fetch('plugins/forms/test_received.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Penumbra-Csrf': '1' }, body: JSON.stringify({ report: 'people', action: 'link', token: 'e2e_other_tab_0001', row: { ID: '102' } }) });
      ck('otherTab', (await r.json()).status === 'success');
      L.click(); await sent(4); ck('stale', /already marked/.test(acf('102')) && !!linkIn('102'), acf('102'));
    },
    // the same on OCC's own tables, in a MySQL of the suite's (page.py looks into them afterwards): the two scripts that ship
    e2eocc: async function () {
      var at = function (name) { return qa('#resultsTable tbody tr').filter(function (t) { return qa('td', t).some(function (c) { return txt(c) === name; }); })[0]; };
      var last = function (name) { var t = at(name); return t ? txt(t.cells[t.cells.length - 1]) : null; };
      is('loaded', ['Adams', 'Baker', 'Lovelace'].map(last), ['Received 02/03/2025', 'Mark received', null]);
      ck('idHidden', !vis(qa('#resultsTable tbody td').filter(function (c) { return txt(c) === '12'; })[0]) && !qa('#resultsTable thead th').some(function (h) { return vis(h) && /OCC_ID|BIRTH/.test(txt(h)); }), qa('#resultsTable thead tr').map(function (t) { return qa('th', t).map(function (h) { return [txt(h).slice(0, 40), vis(h)]; }); }));
      await open(); is('asksMore', qa('.pnb-rs-grid thead th').map(txt), ['Row', 'LAST_NAME', 'FIRST_NAME', 'PERSONNEL_ID', 'BIRTH_DATE', 'UNIT', 'SUPERVISOR', 'ACF_RECEIVED_ON', 'ACF_COMMENTS', 'Submit']);
      key(cell(0, 0), 'Enter'); set(cell(0, 0), 'x'); key(cell(0, 0), 'Enter');   // a second line
      person(0, ['Lovelace', 'Ada', '000555123', '1985-12-10', 'food', "Kit O'Dell", window.__DAY, 'Uses "N95" & gloves']); submit(0).click(); await sent(1);
      ck('unit', sayAt(0) === 'OCC has no unit called food. Did you mean Food Science?' && document.activeElement === cell(0, 4), sayAt(0));
      set(cell(0, 4), 'food science'); submit(0).click(); await sent(2); ck('saves', sayAt(0) === 'Saved' && !submit(0), sayAt(0));
      person(1, ['Adams', 'Ruth', '111222']); submit(1).click(); await sent(3); ck('twice', /personnel ID is already in OCC/.test(sayAt(1)) && document.activeElement === cell(1, 2), sayAt(1));
      person(1, ['Adams', 'Ruth', '']); submit(1).click(); await sent(4); ck('namesake', /fill in the birth date/.test(sayAt(1)) && document.activeElement === cell(1, 3), sayAt(1));
      set(cell(1, 0), ''); set(cell(1, 1), ''); await sleep(20); go().click(); await until(function () { return !!at('Lovelace'); }, 8000); await sleep(100);
      is('inReport', at('Lovelace') ? Array.prototype.map.call(at('Lovelace').cells, txt).slice(-7) : null, ['Lovelace', 'Ada', '000555123', 'Food Science', "Kit O'Dell", 'Uses "N95" & gloves', window.__TODAY]);
      q('[data-replace]', at('Baker')).click(); await sent(5); is('link', last('Baker'), window.__TODAY);
      window.jQuery('#executeQuery').trigger('click'); await sleep(900); is('stays', [last('Baker'), !!q('[data-replace]', at('Ortiz'))], [window.__TODAY, true]);
    }
  };
  (function (d) { var two = function (n) { return ('0' + n).slice(-2); }; window.__DAY = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); window.__TODAY = 'Received ' + two(d.getMonth() + 1) + '/' + two(d.getDate()) + '/' + d.getFullYear(); })(new Date());
  async function shotForm(name) {
    await open(); cell(0, 0).focus();
    paste(cell(0, 0), 'Lovelace\tAda\t000555123\t12/10/1985\tFood Science\tPat Lead\t12/22/2026\tUses a respirator\nTuring\tAl\t000555124\t6/23/1992\tfood\tPat Lead\t\t\nHopper\tGrace\t000555125\t12/9/1986\tChemistry\t\t\tStarts in January'); await sleep(30);
    window.__answer = function (b) { return b.row.LAST_NAME === 'Turing' ? no('OCC has no unit called food. Did you mean Food Science?', { column: 'UNIT' }) : ok(); };
    submit(0).click(); await sent(1); submit(1).click(); await sent(2); cell(1, 4).focus(); await sleep(60);
    await shot(name, '#pnbPasteOverlay .modal-prompt-box');
  }

  // a row saved, one nobody knows the end of, one refused, one with half a date; then the small forms of a narrow window
  async function shotStates(name) {
    await open(); paste(cell(0, 0), 'Lovelace\tAda\t000555123\t12/10/1985\tFood Science\nTuring\tAl\t000555124\t6/23/1992\tChemistry\nHopper\tGrace\t000555125\t12/9/1986\tfood\nCurie\tMarie\t000555126\t11/7/67\tChemistry'); await sleep(30);
    window.__answer = function (b) { return b.row.LAST_NAME === 'Turing' ? no('The database stopped answering, so it is not clear whether this was saved. Look in the report before you try again.', { unknown: true, over: true }) : b.row.LAST_NAME === 'Hopper' ? no('OCC has no unit called food. Did you mean Food Science?', { column: 'UNIT' }) : ok(); };
    submit(0).click(); await sent(1); submit(1).click(); await sent(2); submit(2).click(); await sent(3); cell(3, 1).focus(); await sleep(60);
    await shot(name, '#pnbPasteOverlay .modal-prompt-box');
  }
  async function shotNarrow(name) {
    for (var w of [600, 390]) {
      await cdp([['Emulation.setDeviceMetricsOverride', { width: w, height: 1500, deviceScaleFactor: 1, mobile: false }]]); await sleep(300); await shot(name + '-' + w, '#pnbPasteOverlay .modal-prompt-box');
    }
    await cdp([['Emulation.setDeviceMetricsOverride', { width: 1500, height: 900, deviceScaleFactor: 1, mobile: false }]]);
  }

  var asking = function () { return qa('.modal-prompt-overlay').filter(function (o) { return vis(o) && o.id !== 'pnbPasteOverlay'; })[0] || null; };
  function script(src) { return new Promise(function (r, x) { var s = document.createElement('script'); s.src = src; s.onload = function () { r(); }; s.onerror = x; document.head.appendChild(s); }); }
  async function answer(text) {   // the report's own question, before its first run
    if (!(await until(asking, 45000))) throw new Error('nothing was asked');
    window.__prompted = 1; await sleep(120); set(q('input[type="text"], input:not([type]), textarea', asking()), text); await sleep(30);
    q('.modal-btn-primary', asking()).click();
  }

  (async function () {
    try { if (SCN === 'prompted') await answer('Zoology'); await boot(); await T[SCN](); }
    catch (e) { R.fatal = String((e && e.stack) || e); }
    R.errors = (window.__errors || []).concat(window.__rejections || []);
    if (window.__T_ERR) R.errors.push(window.__T_ERR);
    window.__HCRESULT = R; window.__HCDONE = true;
  })();
})();
