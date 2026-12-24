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
  var clearToast = function () { var t = q('#action_overlay'); if (t) t.textContent = ''; };
  var names = function () { return qa('.pnb-rs-what label').map(txt); };
  function pickWay(label) { var l = qa('.pnb-rs-what label').filter(function (x) { return txt(x) === label; })[0]; q('input', l).click(); }
  function set(el, v) {
    el.focus();
    if (el.type === 'checkbox') { if (el.checked !== v) el.click(); return; }
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function key(el, k, more) { var e = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true, keyCode: { Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, Tab: 9 }[k] || 0 }, more || {})); el.dispatchEvent(e); return e; }
  function paste(el, text) { var dt = new DataTransfer(); dt.setData('text/plain', text); var e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; }
  function person(r, a) { a.forEach(function (v, c) { if (v !== undefined) set(cell(r, c), v); }); }
  var NEW = ['New', 'Person', 'Chemistry', '2026-12-01', true, 'Note'];
  var ROW = { LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: true, COMMENTS: 'Note' };
  var ok = function (m, more) { return { body: JSON.stringify(Object.assign({ status: 'success', message: m || 'Saved' }, more || {})) }; };
  var no = function (m, more, st) { return { status: st || 200, body: JSON.stringify(Object.assign({ status: 'error', message: m }, more || {})) }; };
  async function card() { if (!q('#sbDataSeg').classList.contains('sb-open')) q('#sbDataSeg').click(); await until(function () { return !!q('#sbDataPop .pnb-scratch-open'); }, 800); return q('#sbDataPop .pnb-scratch-open'); }
  async function open() { var b = await card(); if (!b) throw new Error('no Add rows button'); b.click(); if (!(await until(ov, 2000))) throw new Error('no dialog'); await sleep(90); }   // past the focus penumbra_a11y.js gives it
  async function sent(n) { await until(function () { return window.__calls.length >= n; }); await until(function () { return !q('.pnb-rs-grid tr.is-busy') && !q('[data-replace][aria-busy]'); }, 5000); await sleep(20); }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 45000))) throw new Error('boot: never loaded');
    await until(function () { return qa('#resultsTable tbody tr').length > 0 || qa('.group-content tbody tr').length > 0; }, 8000);
    await sleep(350);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  var rowOf = function (id) { return qa('#resultsTable tbody tr').filter(function (t) { return qa('td', t).some(function (c) { return txt(c) === id; }); })[0]; };
  var linkIn = function (id) { return q('[data-replace]', rowOf(id)); };
  var acf = function (id) { var t = rowOf(id); return t ? txt(t.cells[t.cells.length - 1]) : null; };
  async function shot(name, sel) {   // one at a time, each waited for: a busy computer takes its time over a picture
    var el = sel ? q(sel) : null, b = el ? el.getBoundingClientRect() : null;
    window.__SHOTCLIP = b ? { x: Math.max(0, b.left + scrollX - 14), y: Math.max(0, b.top + scrollY - 14), width: Math.min(1500, b.width + 28), height: b.height + 28 } : null;
    window.__SHOT = name;
    if (!(await until(function () { return window.__SHOT === null; }, 40000))) throw new Error('no picture ' + name);
  }

  // the look of the cells: each kind flat on the grid, the refused one ringed, with the focus in it or not
  async function look() {
    await open(); person(0, ['Adams', '', 'Biology', '2026-12-01']);
    window.__answer = function () { return no('First name is needed.', { column: 'FIRST_NAME' }); };
    submit(0).click(); await sent(1); await sleep(40);
    var of = function (c) { var s = getComputedStyle(cell(0, c)); return [s.borderTopWidth, s.backgroundColor, s.boxShadow, s.height]; };
    is('alike', [0, 2, 3, 5].map(of), [of(0), of(0), of(0), of(0)]); is('flat', of(0), ['0px', 'rgba(0, 0, 0, 0)', 'none', '28px']);
    is('scheme', [document.body.classList.contains('is-dark'), getComputedStyle(cell(0, 3)).colorScheme], SCN === 'lookdark' ? [true, 'dark'] : [false, 'normal']);
    var ring = function (c) { var s = getComputedStyle(cell(0, c)); return [s.outlineStyle, s.outlineWidth, s.outlineColor]; };
    var red = document.createElement('i'); red.style.color = 'var(--accent-danger, #c62828)'; cell(0, 1).parentNode.appendChild(red); red = getComputedStyle(red).color;
    var tint = function (c) { var s = getComputedStyle(cell(0, c)).backgroundColor, m = /(?:\/|,[^,]+,[^,]+,)\s*([\d.]+)\s*\)$/.exec(s); return s === 'transparent' ? 0 : m ? +m[1] : 1; };   // how strong: 0 none, 1 solid
    ck('focusIn', document.activeElement === cell(0, 1) && ring(1)[0] === 'solid' && ring(1)[2] !== red, ring(1)); ck('tinted', tint(0) === 0 && tint(1) >= 0.08 && tint(1) <= 0.3, [tint(0), tint(1)]);
    cell(0, 5).focus(); await sleep(20); is('ringed', ring(1), ['solid', '2px', red]); ck('focusRing', ring(5)[0] === 'solid' && ring(5)[1] === '2px' && ring(5)[2] !== red, ring(5));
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
    window.__answer = function (b) { return b.row.OCC_ID === '12' ? ok(window.__TODAY) : no('This was already marked. Run the report again to see it as it is now.'); };
    q('#zzVO').style.display = 'none';   // the rig's View Options stand right under the table
    var n = window.__calls.length; linkIn('Baker').click(); linkIn('Garc\u00eda').click(); await sent(n + 2); rowOf('Baker').scrollIntoView({ block: 'center' }); await sleep(80); await shot(name, '#resultsTable');
  }

  var T = {
    // the dialog as an editor who may import gets it: the script first, its columns each with its own way in, the old ways one click away
    open: async function () {
      await open();
      is('choices', names(), ['New person', 'Rows for this view, or an import']);
      ck('scriptFirst', q('.pnb-rs-what input').checked && ov().classList.contains('is-rs'));
      is('heads', qa('.pnb-rs-grid thead th').map(txt), ['Row', 'LAST_NAME', 'FIRST_NAME', 'UNIT_ID', 'START_DATE', 'ANIMAL_CONTACT', 'COMMENTS', 'Submit']);
      is('kinds', [0, 1, 2, 3, 4, 5].map(function (c) { var e = cell(0, c); return e.tagName === 'SELECT' ? 'select' : e.type; }), ['text', 'text', 'select', 'date', 'checkbox', 'text']);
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
      is('body', b, { report: 'people', entry: 's1', action: 'add', row: ROW });
      ck('token', /^[0-9a-f]{32}$/.test(t), t);
      ck('reply', !submit(0) && q('.pnb-rs-say.is-ok[role="status"]', end(0)) !== null, end(0).innerHTML);
      ck('locked', qa('.pnb-rs-in', trs()[0]).every(function (x) { return x.disabled; }));
      ck('done', txt(go()) === 'Done' && !go().disabled && document.activeElement === go() && txt(q('.modal-btn-secondary.pnb-paste-cancel')) === 'Close', txt(go()));
      ck('notYetRun', window.__HC_HIDES === hides);
      window.__queryResponse.data.push({ ID: '107', LAST_NAME: 'New', FIRST_NAME: 'Person', UNIT_ID: 'Chemistry', START_DATE: '2026-12-01', ANIMAL_CONTACT: 'Y', COMMENTS: 'Note', ACF: null });
      clearToast(); go().click(); await until(function () { return !!rowOf('107'); }, 8000);
      ck('closed', !ov());
      ck('ranAgain', !!rowOf('107') && qa('#resultsTable tr.pnb-scratch-row').length === 0);
      ck('toast', /SAVED: 1 row\./.test(toast()) && !/not submitted/.test(toast()), toast());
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
      ck('tally', status() === '2 rows saved.' && sayAt(0) === 'Saved' && sayAt(1) === 'Saved' && txt(go()) === 'Submit the row', [status(), txt(go())]);
    },
    // the script says no: its reason stays at the row until the column it named is changed; the next try is the same row
    errors: async function () {
      await open(); person(0, ['', 'Person']);
      window.__answer = function (b, n) { return n === 0 ? no('Last name is needed.', { column: 'last_name' }) : n === 1 ? no('The database refused this row. Nothing was saved.') : ok('Saved as 7790'); };
      submit(0).click(); await sent(1);
      ck('says', sayAt(0) === 'Last name is needed.' && q('.pnb-rs-say', end(0)).getAttribute('role') === 'alert', sayAt(0));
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
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
      await open(); person(0, NEW);
      window.__answer = function (b, n) { return n === 0 ? { drop: true } : ok('Saved', { repeat: true }); };
      submit(0).click(); await sent(1);
      ck('says', /not known whether this was saved/.test(sayAt(0) || ''), sayAt(0));
      ck('stays', !!ov() && !q('#ssoRefreshLightbox') && !submit(0).disabled);
      set(cell(0, 5), 'Changed'); submit(0).click(); await sent(2);
      ck('sameToken', window.__calls[0].body.token === window.__calls[1].body.token);
      ck('repeatSaid', /Saved the first time/.test(sayAt(0) || ''), sayAt(0));
    },
    // the sign-in ran out: the sign-in dialog, this one out of its way with the row kept, and the row back afterwards
    signedout: async function () {
      await open(); person(0, NEW); q('#pnbRsAdd').click(); person(1, ['Two', 'T']); clearToast();
      window.__answer = function (b, n) { return n === 0 ? { status: 403, headers: { 'X-Penumbra-Auth': 'expired' }, body: '{"error":"Access Denied."}' } : ok(); };
      go().click(); await until(function () { return !!q('#ssoRefreshLightbox'); }); await sleep(60);
      ck('signIn', !!q('#ssoRefreshLightbox') && !ov());
      ck('stopped', window.__calls.length === 1, window.__calls.length);
      ck('quiet', !/NOT SAVED/.test(toast()), toast());
      q('#ssoRefreshLightbox').remove();
      await open(); ck('back', trs().length === 2 && cell(0, 0).value === 'New' && cell(0, 4).checked && /not been saved/.test(status()), status());
      submit(0).click(); await sent(2);
      ck('sameToken', window.__calls[0].body.token === window.__calls[1].body.token && sayAt(0) === 'Saved');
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
      var got = [];
      for (var i = 0; i < says.length; i++) { submit(0).click(); await sent(i + 1); got.push(sayAt(0)); }
      ck('notFound', /test_add\.php is not in plugins\/forms\//.test(got[0]), got[0]);
      ck('crash', /could not be read/.test(got[1]), got[1]);
      ck('words', /could not be read/.test(got[2]), got[2]);
      ck('refused', got[3] === 'Not for you.', got[3]);
      ck('plain413', got[4] === 'Not saved: the server refused it (413).', got[4]);
      ck('own500', got[5] === 'It could not be checked.', got[5]);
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
        [['Lovelace', 'Ada', 'Biology', '2026-12-01', true], ['Turing', 'Alan', '', '', false]]);
      ck('leftOut', /left out: Shoe size\./.test(status()), status());
      ck('refused', /UNIT_ID \(Physics\)/.test(status()) && /START_DATE \(soon\)/.test(status()), status());
      ck('twoLines', trs().length === 2, trs().length);
      set(cell(1, 0), 'Kept'); paste(cell(1, 1), 'X\tChemistry\nY\tBiology'); await sleep(30);
      is('byPlace', [1, 2].map(function (r) { return [0, 1, 2].map(function (c) { return cell(r, c).value; }); }), [['Kept', 'X', 'Chemistry'], ['', 'Y', 'Biology']]);
      var e = paste(cell(0, 1), 'one value'); ck('plainText', !e.defaultPrevented);
      paste(cell(0, 2), 'chemistry'); ck('onePick', cell(0, 2).value === 'Chemistry');
      paste(cell(0, 3), 'Nov 21, 2026'); ck('oneDate', cell(0, 3).value === '2026-11-21', cell(0, 3).value);
      paste(cell(0, 4), 'N'); ck('oneYes', cell(0, 4).checked === false);
      paste(cell(0, 5), 'a\nb'); await sleep(20);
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
      window.__TYPE = '12'; await until(function () { return window.__TYPE === null; }, 5000); await sleep(40);
      ck('halfTyped', cell(0, 3).value === '' && cell(0, 3).validity.badInput === true, cell(0, 3).value);
      submit(0).click(); await until(function () { return !!sayAt(0); });
      ck('notSent', window.__calls.length === 0 && sayAt(0) === 'START_DATE is not a whole date.', sayAt(0));
      ck('marked', cell(0, 3).getAttribute('aria-invalid') === 'true');
      window.__TYPE = '12252026'; await until(function () { return window.__TYPE === null; }, 5000); await sleep(40);
      ck('whole', cell(0, 3).value === '2026-12-25' && sayAt(0) === null, [cell(0, 3).value, sayAt(0)]);
      submit(0).click(); await sent(1); ck('sent', window.__calls.length === 1 && window.__calls[0].body.row.START_DATE === '2026-12-25');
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
      ck('toast', /NOT SAVED: 1 row was not submitted: it is kept in Add rows until you leave this page\./.test(toast()), toast());
      var hides = window.__HC_HIDES;
      await open();
      ck('back', cell(0, 0).value === 'Half' && cell(0, 1).value === 'Done' && status() === 'The row you typed earlier is back. It has not been saved.', status());
      ck('noRun', window.__HC_HIDES === hides);
      set(cell(0, 0), ''); set(cell(0, 1), '');
      ov().dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(60);
      ck('outsideCloses', !ov());
      await open(); ck('gone', cell(0, 0).value === '' && status() === '', status());
      set(cell(0, 0), 'Esc'); q('#pnbRsAdd').click(); set(cell(1, 0), 'Two'); clearToast(); key(cell(0, 0), 'Escape'); await sleep(80);
      ck('escKeeps', !ov() && /NOT SAVED: 2 rows were not submitted: they are kept/.test(toast()), toast());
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
      await open(); var box = function () { return q('.pnb-rs-scroll'); }, i, c, a = [], b = [], up = []; box().style.width = '430px';   // as a form with more columns than there is room for
      var under = function (el) {   // how much of it is out of sight: right, left, top, bottom
        var r = el.getBoundingClientRect(), o = box().getBoundingClientRect(), e = q('.pnb-rs-grid thead .pnb-rs-end').getBoundingClientRect(), x = o.left + box().clientLeft, y = o.top + box().clientTop + box().clientHeight;
        return [r.right - e.left, x - r.left, e.bottom - r.top, r.bottom - y].map(function (n) { return Math.max(0, Math.round(n)); }).join(' ');
      };
      ck('scrolls', box().scrollWidth > box().clientWidth + 200, [box().scrollWidth, box().clientWidth]);
      for (c = 0; c < 6; c++) { cell(0, c).focus(); await sleep(15); a.push(under(cell(0, c))); }
      for (c = 5; c >= 0; c--) { cell(0, c).focus(); await sleep(15); b.push(under(cell(0, c))); }
      var clear = function (n) { return Array.apply(null, Array(n)).map(function () { return '0 0 0 0'; }); };
      is('along', a, clear(6)); is('back', b, clear(6));
      cell(0, 0).focus(); await sleep(15); box().scrollLeft = 0; await sleep(15);   // a press on a cell that shows in part does not move it away from the pointer
      var part = under(cell(0, 2)); cell(0, 2).dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); cell(0, 2).focus(); await sleep(15);
      var held = under(cell(0, 2)); cell(0, 2).dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); cell(0, 0).focus(); cell(0, 2).focus(); await sleep(15);
      ck('press', part !== '0 0 0 0' && held === part && under(cell(0, 2)) === '0 0 0 0', [part, held, under(cell(0, 2))]);
      person(0, ['New', 'Person', 'Chemistry', '2026-12-01']); cell(0, 1).focus(); box().scrollLeft = 0; await sleep(15);
      window.__answer = function () { return no('This is a long refusal about the first name, so the end of the line takes more room.', { column: 'FIRST_NAME' }); };
      var was = end(0).offsetWidth; submit(0).click(); await sent(1); await sleep(40);
      ck('refused', document.activeElement === cell(0, 1) && end(0).offsetWidth > was + 40 && under(cell(0, 1)) === '0 0 0 0', [was, end(0).offsetWidth, under(cell(0, 1))]);
      paste(cell(0, 0), Array.apply(null, Array(30)).map(function (_, k) { return 'Name' + k; }).join('\n')); await sleep(40);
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
      ck('twins', /more than one match/.test(sayAt(2) || '') && window.__calls.length === 2, sayAt(2));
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
      ck('notYet', toast() === '', toast());
      await until(function () { return /SAVED/.test(toast()); }); ck('saved', /SAVED: 1 row\./.test(toast()), toast());
      await until(function () { return window.__HC_HIDES > hides; }, 6000); ck('ran', window.__HC_HIDES > hides);
      await sleep(300); await open(); person(0, NEW); clearToast(); submit(0).click(); await sleep(40); key(document.activeElement, 'Escape');
      await until(function () { return /NOT SAVED/.test(toast()); }); ck('refused', /NOT SAVED: Too late\. 1 row was not submitted/.test(toast()), toast());
      await open(); ck('back', cell(0, 0).value === 'New');
    },
    // a link in the table: the row of that link goes, hidden columns with it, and the reply takes the link's place in the cell
    link: async function () {
      window.__answer = function () { return Object.assign(ok('Received <b>today</b>'), { wait: 60 }); };
      var h = window._pnbRowSaveHost, r3 = h.row(h.rowIndex(rowOf('103'))), old = r3.get('FIRST_NAME');
      r3.set('FIRST_NAME', '@@HTML<img src="data:,x" onerror="window.__PWN=1">Kit');
      var a = linkIn('103'); a.click(); a.click(); r3.set('FIRST_NAME', old);
      ck('busy', a.getAttribute('aria-busy') === 'true' && /Saving/.test(acf('103')), acf('103'));
      await sent(1); ck('once', window.__calls.length === 1);
      var c = window.__calls[0], b = Object.assign({}, c.body); delete b.token;
      is('url', [c.url, c.type], ['plugins/forms/test_received.php', 'POST']);
      is('row', b, { report: 'people', action: 'link', row: { ID: '103', LAST_NAME: 'O\'Brien', FIRST_NAME: 'Kit', UNIT_ID: 'Biology', START_DATE: '2026-05-20', ANIMAL_CONTACT: 'Y', COMMENTS: 'R&D <lab>', ACF: 'Due Mark received today' } });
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
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
      var says = [no('Already marked.'), { drop: true }, ok('Received', { repeat: true })];
      window.__answer = function (b, n) { return says[n]; };
      linkIn('101').click(); await sent(1);
      ck('says', acf('101') === 'Mark received Already marked.' && q('.pnb-rs-reply', rowOf('101')).getAttribute('role') === 'alert', acf('101'));
      await sleep(2300); ck('stays', /Already marked\./.test(acf('101')));
      linkIn('101').click(); await sent(2); ck('lost', /not known whether this was saved/.test(acf('101')), acf('101'));
      linkIn('101').click(); await sent(3); ck('then', acf('101') === 'Received' && !linkIn('101'), acf('101'));
      var t = window.__calls.map(function (c) { return c.body.token; });
      ck('tokens', t[0] !== t[1] && t[1] === t[2], t);
    },
    // links that stand in no row of the live report, and the lookup links as they always were
    linkno: async function () {
      var put = function (h) { var d = document.createElement('div'); d.id = 'zz' + Math.random().toString(36).slice(2); d.innerHTML = h; document.body.appendChild(d); return d; };
      var out = put('<a href="#" data-replace="plugins/forms/test_received.php">Go</a>'); q('a', out).click(); await sleep(30);
      ck('noRow', /not in a row of the report/.test(txt(out)), txt(out));
      var cardEl = put('<div class="pnb-card" data-row="1"><a href="#" data-replace="plugins/forms/test_received.php">Mark received</a></div>'); q('a', cardEl).click(); await sent(1);
      ck('card', window.__calls.length === 1 && window.__calls[0].body.row.ID === '102' && txt(cardEl) === 'Saved', [window.__calls[0] && window.__calls[0].body.row, txt(cardEl)]);
      ck('tableToo', acf('102') === 'Saved', acf('102'));
      var pv = put('<div class="pnb-card pnb-card-pv" data-row="1"><a href="#" data-replace="plugins/forms/test_received.php">Go</a></div>'); q('a', pv).click(); await sleep(30);
      ck('pivotCard', /not in a row/.test(txt(pv)), txt(pv));
      window._penumbraJournalExploring = true; linkIn('106').click(); await sleep(30); window._penumbraJournalExploring = false;
      ck('notLive', /saves to the live report/.test(acf('106')), acf('106'));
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
      ck('refused', /You added this row to your view/.test(txt(td)) && window.__calls.length === 0, txt(td));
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
      clearToast(); put('Nope').click(); await sleep(40); ck('unknown', /no save script called \u201cNope\u201d/.test(toast()) && !ov(), toast());
      window._penumbraJournalExploring = true; put('s1').click(); await sleep(40); window._penumbraJournalExploring = false;
      ck('notLive', /live, saved report/.test(toast()) && !ov(), toast());
      var clean = window.DOMPurify ? window.DOMPurify.sanitize('<a href="#" data-add-rows="New person" onclick="x()">Add</a>', { ADD_ATTR: ['target'] }) : '';
      ck('survivesCleaning', /data-add-rows="New person"/.test(clean) && !/onclick/.test(clean), clean);
    },
    // View Options > Save scripts, an administrator: a script added, named, its columns ticked with a likely way in, saved with the report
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
      is('ways', qa('option', q('.pnb-rs-as[data-col="LAST_NAME"]')).map(txt), ['Typed text', 'Date', 'Yes / no', 'Pick list: Unit ID', 'Lookup: Supervisor', 'Lookup: Referred by']);
      set(q('.pnb-rs-as[data-col="COMMENTS"]'), 'field:sup'); await sleep(20); ck('as', window._penumbraSaveScripts[0].columns[4].as === 'field:sup');
      set(q('[data-f="who"]'), 'list'); await sleep(30); ck('peopleBox', document.activeElement === q('[data-f="people"]'));
      set(q('[data-f="people"]'), 'JDoe, asmith@ncsu.edu; bad.name'); await sleep(30);
      ck('people', same(window._penumbraSaveScripts[0].people, ['jdoe', 'asmith']) && /not a Unity ID: bad\.name/.test(txt(q('#pnbRsNote'))), [window._penumbraSaveScripts[0].people, txt(q('#pnbRsNote'))]);
      set(q('[data-f="who"]'), 'view'); await sleep(30); ck('peopleGone', !window._penumbraSaveScripts[0].people && !q('[data-f="people"]'));
      var st = window.__T_STATE();
      is('saved', st.viewOptions.saveScripts, [{ id: 's1', use: 'add', label: 'New person', script: 'test_add.php', who: 'view', columns: [{ name: 'LAST_NAME', as: 'text' }, { name: 'UNIT_ID', as: 'field:unit' }, { name: 'START_DATE', as: 'date' }, { name: 'ANIMAL_CONTACT', as: 'yesno' }, { name: 'COMMENTS', as: 'field:sup' }] }]);
      ck('hint', /data-add-rows="New person"/.test(txt(q('.pnb-rs-how'))), txt(q('.pnb-rs-how')));
      await open(); ck('notSavedYet', /Save the report first/.test(status()), status()); key(cell(0, 0), 'Escape'); await sleep(60);
      M().saved(st); await open(); ck('savedNow', status() === '', status()); key(cell(0, 0), 'Escape'); await sleep(60);
      q('#pnbRsNew').click(); await sleep(30); ck('second', qa('.pnb-rs-ent').length === 2 && window._penumbraSaveScripts[1].id === 's2' && window._penumbraSaveScripts[1].script === 'occ_person.php');
      set(qa('[data-f="use"]')[1], 'link'); await sleep(30);
      ck('linkHint', /data-replace="plugins\/forms\/occ_person\.php"/.test(txt(qa('.pnb-rs-how')[1])) && !window._penumbraSaveScripts[1].columns && qa('.pnb-rs-cols').length === 1, txt(qa('.pnb-rs-how')[1]));
      qa('.pnb-rs-rm')[1].click(); await sleep(30); q('#pnbRsNew').click(); await sleep(30);
      ck('newId', window._penumbraSaveScripts[1].id === 's3', window._penumbraSaveScripts[1].id);
      qa('.pnb-rs-rm')[1].click(); await sleep(20); qa('.pnb-rs-rm')[0].click(); await sleep(20);
      ck('allGone', same(window._penumbraSaveScripts, []) && !window.__T_STATE().viewOptions.saveScripts && /was removed/.test(txt(q('#pnbRsNote'))));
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
      is('ways', ways('LAST_NAME'), ['Typed text', 'Date', 'Pick list: Unit ID', 'Lookup: Supervisor', 'Lookup: Referred by']);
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

    // ---- pictures (--shots DIR)
    shotform: async function () { await shotForm('form-light'); },
    shotdark: async function () { await shotForm('form-dark'); await shotSet('settings-dark'); await shotLink('link-dark'); },
    shotset: async function () { await shotSet('settings-light'); await shotLink('link-light'); },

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

  var asking = function () { return qa('.modal-prompt-overlay').filter(function (o) { return vis(o) && o.id !== 'pnbPasteOverlay'; })[0] || null; };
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
