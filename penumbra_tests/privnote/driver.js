// privnote suite - browser half (2026-11-13, PRIVATE_NOTES_SPEC.md section 6). Runs ONE scenario (?scn=)
// against whichever main.js the page loaded and publishes
//   window.__JRRESULT = { scn, asserts: [{id, ok, detail}], errors: [...] } + window.__JRDONE = true.
// The viewer is lee (?me=lee). ?pv=1: K3 holds pat's public root 901 (lee replied 903), lee's public root 905,
// lee's PRIVATE root 902 mentioning pat, and pat's reply 904 in it - oldest first.
//
// GROUND TRUTH: the fake journal server (window.__J) and the strings below, written out by hand from the
// fixture - never computed by the code under test.
(function () {
  var JR = window.__JR || {};
  var SCN = window.__SCN;
  var R = { scn: SCN, asserts: [] };
  function rec(id, ok, detail) { R.asserts.push({ id: id, ok: !!ok, detail: String(detail == null ? '' : detail) }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hides() { return window.__JR_HIDES || 0; }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  function clickEl(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
  function change(el) { el.dispatchEvent(new Event('change', { bubbles: true })); }

  var K3 = window.__NOTED;
  var FLATPV = '2026-10-01 Pat Doe: First look done.\n  ↳ 2026-10-01 Lee Roe: Agreed.\n2026-10-01 Lee Roe: Lee public note.';

  function notesTd(rk) {
    var bs = document.querySelectorAll('#resultsTable > tbody > tr > td[data-column="__JOURNAL_NOTES"] .journal-notes-btn');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk) return bs[i].parentNode;
    return null;
  }
  function card() { return document.querySelector('.journal-pvnote-card'); }
  async function openCard(rk, needItems) {
    var td = notesTd(rk);
    if (!td) throw new Error('no notes cell for ' + rk);
    clickEl(td.querySelector('.journal-notes-btn'));
    await until(function () { var c = card(); return c && c.getAttribute('data-pvn-key') === rk && (!needItems || c.querySelector('.journal-rownote-item')); }, 3000);
    await sleep(120);
    return card();
  }
  function item(id) { var c = card(); return c ? c.querySelector('.journal-rownote-item[data-note-id="' + id + '"]') : null; }
  function postBtn(c) { return c.querySelector('.journal-rownote-post'); }
  function lastPost() { var p = window.__J.posts; return p.length ? p[p.length - 1] : null; }
  function shown(el) { return !!el && el.style.display !== 'none' && !el.hidden; }
  async function post(c) {
    var before = window.__J.posts.length;
    clickEl(postBtn(c));
    await until(function () { return window.__J.posts.length > before; }, 3000);
    await sleep(300);
    return lastPost();
  }
  async function boot() {
    await until(function () { return window.__queryDone >= 1 && hides() >= 1; }, 60000);
    await sleep(300);
    await until(function () { return !window.__jPending; }, 15000);
    await sleep(700);
  }
  async function openPanel() {
    if (!window.PenumbraJournal || !window.PenumbraJournal.open) throw new Error('no PenumbraJournal');
    window.PenumbraJournal.open();
    await until(function () { return document.querySelectorAll('#journalNotesList .journal-note').length > 0; }, 4000);
    await sleep(250);
  }
  async function search(q) {
    $('#tableSearch').val(q);
    await JR.runTableSearch();
    await sleep(150);
    var keys = [];
    document.querySelectorAll('#resultsTable > tbody > tr:not(.search-hidden)').forEach(function (tr) {
      var b = tr.querySelector('td[data-column="__JOURNAL_NOTES"] .journal-notes-btn');
      if (b && tr.style.display !== 'none') keys.push(b.getAttribute('data-row-key'));
    });
    return keys;
  }

  var S = {};
  // ---- the note card: what a private thread looks like, and writing one ------------------------------------
  S.card = async function () {
    var c = await openCard(K3, true);
    var box = c.querySelector('.journal-rownote-private');
    rec('PV-box', !!box && !box.checked && shown(box.closest('.journal-private-toggle')), box ? 'unticked, shown' : 'missing');
    var locked = Array.prototype.map.call(c.querySelectorAll('.journal-rownote-item.is-private'), function (e) { return e.getAttribute('data-note-id'); }).sort();
    rec('PV-lock', JSON.stringify(locked) === '["902","904"]' && !!item('902').querySelector('.journal-rownote-author .journal-priv-lock')
        && !item('901').querySelector('.journal-priv-lock') && !item('905').querySelector('.journal-rownote-author .journal-priv-lock'), JSON.stringify(locked));
    var aud = item('902').querySelector('.journal-rownote-aud');
    rec('PV-aud', !!aud && aud.textContent === 'Private: you, Pat Doe' && !item('904').querySelector('.journal-rownote-aud') && !item('905').querySelector('.journal-rownote-aud'),
        aud ? JSON.stringify(aud.textContent) : 'none');
    var flips = []; c.querySelectorAll('.journal-rownote-priv-btn').forEach(function (b) { flips.push(b.closest('.journal-rownote-item').getAttribute('data-note-id') + '=' + b.getAttribute('data-priv')); });
    flips.sort();
    rec('PV-flipbtn', JSON.stringify(flips) === '["902=0","905=1"]' && /Make your note visible to everyone/.test(item('902').querySelector('.journal-rownote-priv-btn').getAttribute('aria-label')),
        'the thread\'s author flips it (roots of lee\'s only): ' + JSON.stringify(flips));
    var line = c.querySelector('.journal-rownote-privline');
    rec('PV-line-off', !!line && line.hidden, line ? 'hidden ' + line.hidden + ' "' + line.textContent + '"' : 'missing');
    box.checked = true; change(box); await sleep(60);
    rec('PV-line-me', !line.hidden && line.textContent === 'Only you will see this.', JSON.stringify(line.textContent));
    var inp = c.querySelector('.journal-rownote-input');
    inp.textContent = '@pat budget figures'; inp.classList.remove('is-empty');
    change(box); await sleep(60);
    rec('PV-line-mention', line.textContent === 'Only you and @pat will see this.', JSON.stringify(line.textContent));
    var p = await post(c);
    rec('PV-post', !!p && p.action === 'add' && p['private'] === 1 && !p.parent_id && p.note_text === '@pat budget figures', JSON.stringify(p));
    var box2 = card().querySelector('.journal-rownote-private'), line2 = card().querySelector('.journal-rownote-privline');
    // (privbox) the box remembers its last setting on the report: the next note starts private too
    rec('PV-post-keep', !!box2 && box2.checked && !line2.hidden && line2.textContent === 'Only you will see this.',
        'the next note starts as the box was left: ticked ' + (box2 && box2.checked) + ', line ' + JSON.stringify(line2 && line2.textContent));
    clickEl(item('904').querySelector('.journal-rownote-reply-btn')); await sleep(120);
    c = card();
    var tg = c.querySelector('.journal-private-toggle'), ln = c.querySelector('.journal-rownote-privline');
    rec('PV-reply', !!tg && !shown(tg) && !ln.hidden && ln.textContent === 'Replying in a private thread: you, Pat Doe.', 'box shown ' + shown(tg) + ', line ' + JSON.stringify(ln.textContent));
    c.querySelector('.journal-rownote-input').textContent = 'a quiet reply';
    p = await post(c);
    rec('PV-reply-post', !!p && p.action === 'add' && String(p.parent_id) === '902' && !('private' in p), JSON.stringify(p));
    c = card(); tg = c.querySelector('.journal-private-toggle'); ln = c.querySelector('.journal-rownote-privline');
    rec('PV-reply-after', shown(tg) && tg.querySelector('input').checked && !ln.hidden && ln.textContent === 'Only you will see this.',
        'reply mode over: the box back, still ticked (privbox) ' + shown(tg) + ' / ' + tg.querySelector('input').checked + ', line ' + JSON.stringify(ln.textContent));
    clickEl(item('902').querySelector('.journal-rownote-edit-btn')); await sleep(120);
    c = card(); tg = c.querySelector('.journal-private-toggle'); ln = c.querySelector('.journal-rownote-privline');
    rec('PV-edit', !shown(tg) && ln.hidden && postBtn(c).textContent === 'Save', 'an edit keeps the note\'s privacy: box shown ' + shown(tg) + ', line hidden ' + ln.hidden);
  };

  // ---- the author's flip both ways (D2), the questions (D6) ---------------------------------------------------
  S.flip = async function () {
    await openCard(K3, true);
    var n0 = window.__confirms.length, before = window.__J.posts.length;
    clickEl(item('905').querySelector('.journal-rownote-priv-btn'));
    await until(function () { return window.__J.posts.length > before; }, 3000);
    var q = window.__confirms[n0] || '', p = lastPost();
    rec('PV-flip-ask', q === 'Only you will see it from now on. Emails already sent can\'t be recalled, and anyone with the report open may still see it until their page next checks for notes.', JSON.stringify(q));
    rec('PV-flip-post', !!p && p.action === 'set_private' && String(p.note_id) === '905' && p['private'] === 1, JSON.stringify(p));
    await until(function () { var x = item('905'); return x && x.classList.contains('is-private'); }, 3000);
    await sleep(150);
    var it = item('905'), st = card().querySelector('.journal-rownote-status');
    rec('PV-flip-after', !!it && it.classList.contains('is-private') && !!it.querySelector('.journal-rownote-priv-btn[data-priv="0"]')
        && st.textContent === 'Made private: only you can see this thread now.' && document.activeElement === it.querySelector('.journal-rownote-priv-btn'),
        'lock ' + (it && it.classList.contains('is-private')) + ', status ' + JSON.stringify(st.textContent) + ', focus on its button ' + (it && document.activeElement === it.querySelector('.journal-rownote-priv-btn')));
    n0 = window.__confirms.length; before = window.__J.posts.length;
    clickEl(item('902').querySelector('.journal-rownote-priv-btn'));
    await until(function () { return window.__J.posts.length > before; }, 3000);
    q = window.__confirms[n0] || ''; p = lastPost();
    rec('PV-unflip-ask', q === 'Make this thread visible to everyone who can open the report? This also shows 1 reply by Pat Doe, written while the thread was private.', JSON.stringify(q));
    rec('PV-unflip-post', !!p && p.action === 'set_private' && String(p.note_id) === '902' && p['private'] === 0, JSON.stringify(p));
    await until(function () { var x = item('902'); return x && !x.classList.contains('is-private'); }, 3000);
    await sleep(150);
    rec('PV-unflip-after', !item('902').classList.contains('is-private') && !item('904').classList.contains('is-private') && !item('902').querySelector('.journal-rownote-aud')
        && card().querySelector('.journal-rownote-status').textContent === 'Made visible to everyone who can open the report.', 'the thread is public: no lock, no audience line');
  };

  // ---- what leaves the page --------------------------------------------------------------------------------
  S.output = async function () {
    var t = window.Penumbra.journalRowNotesText(K3);
    rec('PV-out-text', t === FLATPV, JSON.stringify(t));
    var td = notesTd(K3);
    rec('PV-out-cell', window.Penumbra.journalExportCell(td) === FLATPV, 'copies, downloads and emails read the same text');
    rec('PV-newest', window.Penumbra.journalRowNewestOutputNote(K3) === 'Lee public note.', JSON.stringify(window.Penumbra.journalRowNewestOutputNote(K3)));
    var pv = td.querySelector('.journal-notes-preview');
    rec('PV-preview-own', !!pv && pv.textContent === 'Got it, quietly.', 'the cell previews the newest note its viewer may see: ' + (pv && pv.textContent));
    var btn = td.querySelector('.journal-notes-btn');
    rec('PV-tip', /^5 notes \(2 private\) on this row - click to view\. Newest: Got it, quietly\.$/.test(btn.getAttribute('aria-label') || ''), btn.getAttribute('aria-label'));
  };
  S.cellcopy = async function () {
    var cs = window.Penumbra.cellSel;
    var v = cs && cs._cellText ? cs._cellText(notesTd(K3)) : null;
    rec('PV-cell-copy', v === 'Lee public note.', 'a copied cell (notes kept out of copies): the newest note that may leave: ' + JSON.stringify(v));
  };
  S.search = async function () {
    var r = await search('quietly');
    rec('PV-search', r.length === 1 && r[0] === K3, 'the page\'s own search finds a private note its viewer holds: ' + JSON.stringify(r));
  };

  // ---- a Shared-note report ------------------------------------------------------------------------------
  S.shared = async function () {
    var n = window.Penumbra.journalSharedNoteOf(K3);
    rec('PV-shared-of', !!n && String(n.ID) === '905', 'the row\'s note is its newest PUBLIC root: ' + (n && n.ID));
    var c = await openCard(K3, false);
    rec('PV-shared-nobox', !!c && !c.querySelector('.journal-rownote-private'), 'no Private box on a row\'s Shared note');
  };

  // ---- the Journal panel ---------------------------------------------------------------------------------
  S.panel = async function () {
    await openPanel();
    var tg = document.getElementById('journalPrivateToggle'), box = document.getElementById('journalPrivateBox');
    rec('PV-panel-box', !!tg && !!box && !box.checked && shown(tg), tg ? 'there' : 'missing');
    var locked = Array.prototype.map.call(document.querySelectorAll('#journalNotesList .journal-note.is-private'), function (e) { return e.getAttribute('data-note-id'); }).sort();
    rec('PV-panel-lock', JSON.stringify(locked) === '["902","904"]', JSON.stringify(locked));
    var aud = document.querySelector('#journalNotesList .journal-note[data-note-id="902"] .journal-note-aud');
    rec('PV-panel-aud', !!aud && aud.textContent === 'Private: you, Pat Doe', aud ? JSON.stringify(aud.textContent) : 'none');
    var flips = []; document.querySelectorAll('#journalNotesList .journal-note-priv-btn').forEach(function (b) { flips.push(b.closest('.journal-note').getAttribute('data-note-id') + '=' + b.getAttribute('data-priv')); });
    flips.sort();
    rec('PV-panel-flips', JSON.stringify(flips) === '["802=1","902=0","905=1"]', JSON.stringify(flips));
    box.checked = true; change(box); await sleep(60);
    var line = document.getElementById('journalPrivLine');
    rec('PV-panel-line', !!line && !line.hidden && line.textContent === 'Only you will see this.', line ? JSON.stringify(line.textContent) : 'missing');
    document.getElementById('journalNoteText').textContent = 'a private report note';
    document.getElementById('journalNoteText').classList.remove('is-empty');
    var before = window.__J.posts.length;
    clickEl(document.getElementById('journalPostBtn'));
    await until(function () { return window.__J.posts.length > before; }, 3000);
    var p = lastPost();
    rec('PV-panel-post', !!p && p.action === 'add' && p['private'] === 1 && !p.parent_id, JSON.stringify(p));
    await sleep(400);
    var box3 = document.getElementById('journalPrivateBox'), line3 = document.getElementById('journalPrivLine');
    rec('PV-panel-keep', !!box3 && box3.checked && !!line3 && !line3.hidden && line3.textContent === 'Only you will see this.',
        'the next note starts as the box was left (privbox): ticked ' + (box3 && box3.checked) + ', line ' + JSON.stringify(line3 && line3.textContent));
  };

  // ---- (privbox, 2026-11-13) the box remembers its last setting per report, in this browser --------------------
  // The harness clears the stored setting as each scenario page loads; K3's card and the Journal panel share it.
  S.sticky = async function () {
    var KEY = 'penumbra_journal_private';
    var stored = function () { try { return localStorage.getItem(KEY); } catch (e) { return 'ERR'; } };
    async function closeCard() { var c = card(); if (c) clickEl(c.querySelector('.journal-rownote-close')); await until(function () { return !card(); }, 2000); await sleep(100); }
    var c = await openCard(K3, true);
    var box = c.querySelector('.journal-rownote-private');
    rec('PV-sticky-off', !!box && !box.checked && stored() === null, 'never ticked on this report: unticked, nothing stored (' + stored() + ')');
    box.checked = true; change(box); await sleep(60);
    rec('PV-sticky-store', stored() === '{"jrfix":1}', 'a tick is remembered for this report: ' + stored());
    await closeCard();
    c = await openCard(K3, true);
    box = c.querySelector('.journal-rownote-private');
    var line = c.querySelector('.journal-rownote-privline');
    rec('PV-sticky-open', !!box && box.checked && !line.hidden && line.textContent === 'Only you will see this.',
        'the card opened again: ticked ' + (box && box.checked) + ', line ' + JSON.stringify(line && line.textContent) + ' hidden ' + (line && line.hidden));
    await closeCard();
    await openPanel();
    var pbox = document.getElementById('journalPrivateBox'), pline = document.getElementById('journalPrivLine');
    rec('PV-sticky-panel', !!pbox && pbox.checked && !!pline && !pline.hidden && pline.textContent === 'Only you will see this.',
        'the Journal panel shares it: ticked ' + (pbox && pbox.checked) + ', line ' + JSON.stringify(pline && pline.textContent));
    pbox.checked = false; change(pbox); await sleep(60);
    rec('PV-sticky-clear', stored() === null && pline.hidden, 'unticked in the panel: nothing stored (' + stored() + '), line hidden ' + pline.hidden);
    clickEl(document.querySelector('#journalLightbox .close-lightbox'));
    await until(function () { return !$('#journalLightbox').is(':visible'); }, 2000); await sleep(150);
    c = await openCard(K3, true);
    box = c.querySelector('.journal-rownote-private');
    rec('PV-sticky-off-again', !!box && !box.checked, 'unticked in the panel: the card starts public (' + (box && box.checked) + ')');
    await closeCard();
    localStorage.setItem(KEY, '{"another-report":1}');
    c = await openCard(K3, true);
    box = c.querySelector('.journal-rownote-private');
    rec('PV-sticky-other', !!box && !box.checked, 'another report left ticked: this one starts public (' + (box && box.checked) + ')');
    await closeCard();
    localStorage.setItem(KEY, '{"jrfix":1}');
    var getI = Storage.prototype.getItem, setI = Storage.prototype.setItem, errs = window.__errors.length;
    Storage.prototype.getItem = function () { throw new Error('storage refused'); };
    Storage.prototype.setItem = function () { throw new Error('storage refused'); };
    try {
      c = await openCard(K3, true);
      box = c.querySelector('.journal-rownote-private');
      var atOpen = !!box && !box.checked;
      box.checked = true; change(box); await sleep(60);
      line = c.querySelector('.journal-rownote-privline');
      rec('PV-sticky-nostorage', atOpen && box.checked && line.textContent === 'Only you will see this.' && window.__errors.length === errs,
          'storage refused: unticked at open ' + atOpen + ', a tick still works ' + JSON.stringify(line.textContent) + ', page errors ' + (window.__errors.length - errs));
    } finally { Storage.prototype.getItem = getI; Storage.prototype.setItem = setI; }
  };

  // ---- no flag in the table yet; the delete question --------------------------------------------------------
  // ---- kept notes (2026-12-23, ntsweep) -----------------------------------------------------------------------
  var KEYP = 'penumbra_journal_private';
  function rk(i) { return window.__keyOf(window.__rowsFixture[i]); }
  function pb(c) { return c.querySelector('.journal-rownote-private'); }
  function ln(c) { var l = c.querySelector('.journal-rownote-privline'); return l && !l.hidden ? l.textContent : ''; }
  function tx(c) { var i = c.querySelector('.journal-rownote-input'); return i ? (i._mentionMf ? i._mentionMf.getText() : i.textContent) : null; }
  function stat(c) { var s = c.querySelector('.journal-rownote-status'); return s ? s.textContent : ''; }
  function fin(c) { return c.querySelector('.journal-attach-input'); }
  function fname(c) { var f = fin(c); return f && f.files && f.files[0] ? f.files[0].name : ''; }
  function put(c, t) { var i = c.querySelector('.journal-rownote-input'); i.textContent = t; i.classList.toggle('is-empty', !t); i.dispatchEvent(new Event('input', { bubbles: true })); }
  function pick(c, name, at) { var dt = new DataTransfer(); dt.items.add(new File(['x'], name, { type: 'application/pdf', lastModified: at || 1700000000000 })); fin(c).files = dt.files; $(fin(c)).trigger('change'); }
  function unpick(c) { var b = c.querySelector('.journal-attach-clear'); if (b) clickEl(b); }
  async function tick(c, on) { var b = pb(c); if (b.checked !== on) { b.checked = on; change(b); } await sleep(40); }
  async function shut() { var c = card(); if (c) clickEl(c.querySelector('.journal-rownote-close')); await until(function () { return !card(); }, 2000); await sleep(60); }
  async function prefOff(i) { var c = await openCard(rk(i)); await tick(c, true); await tick(c, false); await shut(); }   // another row's card leaves the box unticked
  function toast() { var o = document.getElementById('action_overlay'); return o ? o.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function say(c) { return c ? 'text ' + JSON.stringify(tx(c)) + ', Private ' + (pb(c) ? (pb(c).checked ? 'TICKED' : 'not ticked') : 'none') + ', line ' + JSON.stringify(ln(c)) + ', file ' + JSON.stringify(fname(c)) + ', status ' + JSON.stringify(stat(c)) : 'no card'; }
  function listed(root, t) { return Array.prototype.some.call(root.querySelectorAll('.journal-rownote-item'), function (e) { return e.textContent.indexOf(t) >= 0; }); }
  // the server holds every add and edit until it is told: ok(i, more) lands request i, no(i, status, json) refuses it
  var held = [], holding = false, realAjax = null;
  function hold(on) {
    holding = on;
    if (realAjax) return;
    realAjax = jQuery.ajax;
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {}), body = null;
      if (holding && /manage_journal\.php/.test(String(o.url || ''))) {
        if (o.data instanceof FormData) { body = {}; o.data.forEach(function (v, k) { body[k] = v; }); }
        else if (typeof o.data === 'string') { try { body = JSON.parse(o.data); } catch (e) { body = null; } }
      }
      if (!body || (body.action !== 'add' && body.action !== 'edit')) return realAjax.apply(this, arguments);
      var d = jQuery.Deferred(), p = d.promise();
      p.abort = function () { d.reject({ status: 0, statusText: 'abort' }, 'abort'); };
      window.__J.posts.push(body);
      held.push({ body: body, d: d });
      return p;
    };
  }
  var nextId = 990;
  async function ok(i, more) {
    var h = held[i], b = h.body, J = window.__J;
    if (b.action === 'add') {
      var ty = null;
      if (b.parent_id) Object.keys(J.notes).forEach(function (k) { J.notes[k].forEach(function (n) { if (String(n.ID) === String(b.parent_id)) ty = n; }); });
      var n = { ID: String(++nextId), REPORT_ID: 7, SCOPE: b.scope || 'report', ROW_KEY: b.row_key || null, NOTE_TEXT: b.note_text, CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Roe', CREATED_AT: '2026-10-04 09:00:' + nextId % 60,
                PARENT_ID: b.parent_id || null, IS_PRIVATE: (+b['private'] || (ty && +ty.IS_PRIVATE)) ? '1' : '0' };
      if (b.attachment) { n.ATTACH_NAME = b.attachment.name; n.ATTACH_MIME = 'application/pdf'; n.ATTACH_SIZE = 1; }
      if (b.row_key) { J.notes[b.row_key] = (J.notes[b.row_key] || []).concat([n]); J.counts[b.row_key] = J.notes[b.row_key].length; } else J.report.push(n);
    } else Object.keys(J.notes).map(function (k) { return J.notes[k]; }).concat([J.report]).forEach(function (l) { l.forEach(function (x) { if (String(x.ID) === String(b.note_id)) x.NOTE_TEXT = b.note_text; }); });
    h.d.resolve(jQuery.extend({ status: 'success', mention_results: [] }, more || {}), 'success', { status: 200 });
    await sleep(260);
  }
  async function no(i, status, json) { held[i].d.reject({ status: status, responseJSON: json || null, responseText: json ? JSON.stringify(json) : '' }, 'error'); await sleep(260); }
  async function send(c) { var n = held.length; clickEl(postBtn(c)); await until(function () { return held.length > n; }, 3000); await sleep(40); return n; }   // -> its number

  // Private, and the reply a note was: every way the note card keeps one
  S.draftpriv = async function () {
    var c = await openCard(rk(0)), p;
    await tick(c, true); put(c, 'Confidential: about Pat'); await shut();
    await prefOff(1);
    c = await openCard(rk(0));
    rec('DP-keep', tx(c) === 'Confidential: about Pat' && pb(c).checked && ln(c) === 'Only you will see this.', 'ticked, closed, another card left unticked: ' + say(c));
    p = await post(c);
    rec('DP-keep-post', !!p && p['private'] === 1 && p.note_text === 'Confidential: about Pat', JSON.stringify(p));
    rec('DP-keep-next', !pb(card()).checked && ln(card()) === '' && localStorage.getItem(KEYP) === null, 'the next note follows the remembered setting, which this did not change: ' + say(card()) + ', stored ' + localStorage.getItem(KEYP));
    // the other way round: written for everyone, and the box is remembered ticked since
    c = card(); put(c, 'For everyone'); await shut();
    localStorage.setItem(KEYP, '{"jrfix":1}');
    c = await openCard(rk(0));
    rec('DP-public', tx(c) === 'For everyone' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    p = await post(c);
    rec('DP-public-post', !!p && p['private'] === 1 && pb(card()).checked, JSON.stringify(p) + '; the next note as remembered: ' + say(card()));
    await shut(); localStorage.removeItem(KEYP);
    // the app's own tick: a reply in a private thread cancelled
    c = await openCard(K3, true);
    clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(80);
    put(c, 'For Pat only'); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    var was = pb(c).checked; await shut();
    c = await openCard(K3, true);
    rec('DP-app', was && tx(c) === 'For Pat only' && pb(c).checked && ln(c) === 'Only you will see this.' && localStorage.getItem(KEYP) === null, 'the app ticked it (' + was + '): ' + say(c));
    p = await post(c);
    rec('DP-app-post', !!p && p['private'] === 1, JSON.stringify(p));
    // its thread made public while the reply waited: said, and private again when the reply is dropped
    clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(80);
    put(c, 'Quiet answer'); await shut();
    window.__J.notes[K3].forEach(function (n) { if (n.ID === '902' || n.ID === '904') n.IS_PRIVATE = '0'; });
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
    c = await openCard(K3, true);
    rec('DP-open', tx(c) === 'Quiet answer' && ln(c) === 'This thread is visible to everyone now: everyone who can open the report will see your reply.', say(c));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    rec('DP-open-cancel', pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    // its thread deleted while the reply is written, and while it waits
    window.__J.notes[K3].forEach(function (n) { if (n.ID === '902' || n.ID === '904') n.IS_PRIVATE = '1'; });
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
    c = card(); put(c, 'Answer one'); clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(80);
    var all = window.__J.notes[K3];
    window.__J.notes[K3] = all.filter(function (n) { return n.ID !== '902' && n.ID !== '904'; });
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
    was = pb(c).checked; await shut();
    c = await openCard(K3, true);
    rec('DP-gone', was && tx(c) === 'Answer one' && pb(c).checked && ln(c) === 'Only you will see this.', 'ticked as the thread went (' + was + '): ' + say(c));
    put(c, ''); await tick(c, false); await shut();
    window.__J.notes[K3] = all; window.Penumbra.journalRowNotesChanged(); await sleep(300);
    c = await openCard(K3, true);
    clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(80);
    put(c, 'Answer two'); await shut();
    window.__J.notes[K3] = all.filter(function (n) { return n.ID !== '902' && n.ID !== '904'; });
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
    c = await openCard(K3, true);
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
    rec('DP-gone-shut', tx(c) === 'Answer two' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    put(c, ''); await tick(c, false); await shut();
    // text from elsewhere goes after the note brought back
    c = await openCard(rk(4)); await tick(c, true); put(c, 'Kept words'); await shut(); await prefOff(1);
    c = await openCard(rk(4));
    window.Penumbra.noteCardPrefill('added words'); await sleep(60);
    rec('DP-add', tx(c) === 'Kept words added words' && pb(c).checked, say(c));
    // ...and as Quick actions hand it over (penumbra_palette.js prefillCard): the box's own words with the new ones after them, or
    // the typed words alone when the box holds them already
    window.Penumbra.noteCardPrefill(tx(c) + ' and more'); await sleep(60); var q = tx(c);
    window.Penumbra.noteCardPrefill('added'); await sleep(60);
    rec('DP-add-quick', q === 'Kept words added words and more' && tx(c) === q && pb(c).checked, 'first ' + JSON.stringify(q) + ', then ' + say(c));
    // a word the kept note holds only as part of another one is added all the same; none at all changes nothing
    put(c, 'Yesterday was fine'); window.Penumbra.noteCardPrefill('Yes'); await sleep(60); q = tx(c); window.Penumbra.noteCardPrefill(''); await sleep(60);
    var q2 = tx(c); put(c, 'Jos\u00e9 was here'); window.Penumbra.noteCardPrefill('Jos'); await sleep(60);
    rec('DP-add-part', q === 'Yesterday was fine Yes' && q2 === q && tx(c) === 'Jos\u00e9 was here Jos', 'first ' + JSON.stringify(q) + ', then ' + JSON.stringify(q2) + ', then ' + say(c));
  };

  // ...the box in a card of the card view (its panel drawn here as penumbra_cards.js draws it)
  function drawInline(key) {
    var h = document.createElement('div'); h.className = 'nc-inline'; h.style.cssText = 'position:fixed;right:10px;top:10px;width:420px;z-index:5;background:#fff';
    h.innerHTML = window.Penumbra.journalInlineNotes.html(key, 'Notes');
    document.body.appendChild(h); window.Penumbra.journalInlineNotes.adopt(h);
    return h.querySelector('.journal-rownote-inline');
  }
  async function inlineAdd(p) { clickEl(p.querySelector('.journal-rownote-addbtn')); await until(function () { return !!p.querySelector('.journal-rownote-input'); }, 1500); await sleep(60); return p; }
  // the card details window closed over the box (penumbra_cards.js closeDetails): the box folds, but an edit not saved yet stays in it, hidden
  function hideDet(p) {
    var b = p.querySelector('.journal-rownote-post');
    if (p.classList.contains('is-composing') && !(b && !b.disabled && p.classList.contains('is-editing'))) window.Penumbra.journalInlineNotes.close(p, false);
    p.parentNode.style.display = 'none';
  }
  async function inlineCancel(p) { clickEl(p.querySelector('.journal-rownote-inlinecancel')); await sleep(60); }
  S.draftinline = async function () {
    var a = drawInline(rk(5)), p, c;
    await inlineAdd(a); await tick(a, true); put(a, 'Inline secret'); await inlineCancel(a);
    await prefOff(1);
    await inlineAdd(a);
    rec('DI-keep', tx(a) === 'Inline secret' && pb(a).checked && ln(a) === 'Only you will see this.', say(a));
    p = await post(a);
    rec('DI-post', !!p && p['private'] === 1 && !a.querySelector('.journal-rownote-input'), JSON.stringify(p) + ', composer folded ' + !a.querySelector('.journal-rownote-input'));
    await inlineAdd(a); put(a, 'Inline for all'); await inlineCancel(a);
    localStorage.setItem(KEYP, '{"jrfix":1}');
    await inlineAdd(a);
    rec('DI-public', tx(a) === 'Inline for all' && pb(a).checked && ln(a) === 'Only you will see this.', say(a));
    await inlineCancel(a); window.Penumbra.journalInlineNotes.compose(a, 'and a word more'); await sleep(80);   // Add a note from the card's menu, or Quick actions, with a text
    rec('DI-add', tx(a) === 'Inline for all and a word more' && pb(a).checked, say(a));
    // from the box in the card to the note card of the same row
    await tick(a, true); await tick(a, false); put(a, 'Crossing over'); a.querySelector('.journal-rownote-private').checked = true; await inlineCancel(a);
    c = await openCard(rk(5));
    rec('DI-cross', tx(c) === 'Crossing over' && pb(c).checked, say(c));
    put(c, ''); await tick(c, false); await shut();
    // a box left open where it is not seen (the details window closed over it): the next one opened on the row takes its text along
    await inlineAdd(a); await tick(a, true); put(a, 'Left in the window'); hideDet(a);
    await prefOff(1);
    var b = drawInline(rk(5)); await inlineAdd(b);
    rec('DI-hidden', tx(b) === 'Left in the window' && pb(b).checked && !a.querySelector('.journal-rownote-input'), say(b) + ', the hidden box folded ' + !a.querySelector('.journal-rownote-input'));
    put(b, ''); await tick(b, false); await inlineCancel(b);
    // a post on its way in a card no longer drawn (penumbra_cards.js closes the box it took off the page): what was typed since is kept
    hold(true);
    await inlineAdd(b); put(b, 'On its way'); var n = await send(b);
    put(b, 'Typed since'); b.parentNode.removeChild(b); window.Penumbra.journalInlineNotes.close(b, false);
    await ok(n);
    var d = drawInline(rk(5)); await inlineAdd(d);
    rec('DI-detached', tx(d) === 'Typed since' && listed(d, 'On its way'), say(d) + ', posted note listed ' + listed(d, 'On its way'));
    // a post, then an edit, that fail when the details window is closed over their box: said, and kept as they were left
    put(d, 'From the window'); await tick(d, true); n = await send(d);
    put(d, 'From the window, and more'); hideDet(d); await prefOff(1);
    await no(n, 500, { message: 'busy' });
    var t = toast(), e = drawInline(rk(5)); await inlineAdd(e);
    rec('DI-hidden-fail', /NOT SAVED: busy Your note is kept as a draft/.test(t) && !d.querySelector('.journal-rownote-input') && tx(e) === 'From the window, and more' && pb(e).checked && ln(e) === 'Only you will see this.',
        'toast ' + JSON.stringify(t.slice(-130)) + '; opened again: ' + say(e));
    put(e, ''); await tick(e, false); await inlineCancel(e);
    var f = drawInline(K3), g; clickEl(f.querySelector('.journal-rownote-item[data-note-id="905"] .journal-rownote-edit-btn')); await sleep(100);
    put(f, 'Lee, edited in the window'); n = await send(f); hideDet(f);
    await no(n, 500, { message: 'busy' });
    t = toast(); g = drawInline(K3); await inlineAdd(g);
    rec('DI-hidden-edit', /NOT SAVED: busy Your edit is kept/.test(t) && !f.querySelector('.journal-rownote-input') && tx(g) === 'Lee, edited in the window' && postBtn(g).textContent === 'Save',
        'toast ' + JSON.stringify(t.slice(-200)) + '; opened again: ' + say(g) + ', button ' + JSON.stringify(postBtn(g).textContent));
  };

  // ...the Journal panel
  async function shutPanel() { clickEl(document.querySelector('#journalLightbox .close-lightbox')); await until(function () { return !$('#journalLightbox').is(':visible'); }, 2000); await sleep(100); }
  function pnl() {
    var i = document.getElementById('journalNoteText'), b = document.getElementById('journalPrivateBox'), l = document.getElementById('journalPrivLine');
    var f = document.querySelector('#journalComposer .journal-attach-input');
    return { text: i._mentionMf ? i._mentionMf.getText() : i.innerText.trim(), on: !!b && b.checked, line: l && !l.hidden ? l.textContent : '', file: f && f.files && f.files[0] ? f.files[0].name : '',
             status: (document.getElementById('journalStatusLine') || {}).textContent || '' };
  }
  function pput(t) { var i = document.getElementById('journalNoteText'); i.textContent = t; i.classList.toggle('is-empty', !t); i.dispatchEvent(new Event('input', { bubbles: true })); }
  async function ptick(on) { var b = document.getElementById('journalPrivateBox'); if (b.checked !== on) { b.checked = on; change(b); } await sleep(40); }
  async function ppost() { var n = window.__J.posts.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return window.__J.posts.length > n; }, 3000); await sleep(300); return lastPost(); }
  S.draftpanel = async function () {
    await openPanel(); await ptick(true); pput('Panel secret'); await sleep(300); await shutPanel();
    await prefOff(1);
    await openPanel();
    var s = pnl();
    rec('DL-keep', s.text === 'Panel secret' && s.on && s.line === 'Only you will see this.', JSON.stringify(s));
    var p = await ppost(); s = pnl();
    rec('DL-post', !!p && p['private'] === 1 && !s.on && s.line === '', JSON.stringify(p) + '; the next note as remembered: ' + JSON.stringify(s));
    pput('Panel for all'); await sleep(300); await shutPanel();
    localStorage.setItem(KEYP, '{"jrfix":1}');
    await openPanel(); s = pnl();
    rec('DL-public', s.text === 'Panel for all' && !s.on && s.line === '', JSON.stringify(s));
    pput(''); await sleep(300); await shutPanel();
    window.PenumbraJournal.open(); s = pnl();
    var at = s.on; await sleep(500); s = pnl();
    rec('DL-empty', at && s.on && s.line === 'Only you will see this.', 'an empty box follows the remembered setting, at once ' + at + ', then ' + JSON.stringify(s));
    // a file alone, for a private note
    var f = document.querySelector('#journalComposer .journal-attach-input'), dt = new DataTransfer(); dt.items.add(new File(['x'], 'salary.pdf', { type: 'application/pdf' }));
    f.files = dt.files; $(f).trigger('change'); await shutPanel(); await prefOff(1); await openPanel(); s = pnl();
    rec('DL-file', s.file === 'salary.pdf' && s.on, JSON.stringify(s));
    clickEl(document.querySelector('#journalComposer .journal-attach-clear')); await shutPanel(); await openPanel();
    // a reply written for a private thread that everyone sees now
    clickEl(document.querySelector('#journalNotesList .journal-note-reply-btn[data-reply-id="902"]')); pput('Quiet panel answer'); await sleep(300); await shutPanel();
    window.__J.notes[K3].forEach(function (n) { if (n.ID === '902' || n.ID === '904') n.IS_PRIVATE = '0'; });
    await openPanel(); s = pnl();
    var l1 = s.line; clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60); s = pnl();
    rec('DL-open', l1 === 'This thread is visible to everyone now: everyone who can open the report will see your reply.' && s.on && s.line === 'Only you will see this.', JSON.stringify(l1) + ', then cancelled: ' + JSON.stringify(s));
    pput(''); await sleep(300); await shutPanel(); await openPanel();
    // a file picked while a private note posts
    hold(true); await ptick(true); pput('First, private'); var n = held.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return held.length > n; }, 2000);
    localStorage.removeItem(KEYP); f = document.querySelector('#journalComposer .journal-attach-input'); dt = new DataTransfer(); dt.items.add(new File(['x'], 'next.pdf', { type: 'application/pdf' })); f.files = dt.files; $(f).trigger('change');
    await ok(n); await sleep(300); s = pnl();
    rec('DL-sent', s.file === 'next.pdf' && s.on && s.line === 'Only you will see this.', JSON.stringify(s));
    hold(false); clickEl(document.querySelector('#journalComposer .journal-attach-clear')); await ptick(false);
    pput('Long draft with the words'); await sleep(100); window.PenumbraJournal.compose('the words'); await sleep(300); s = pnl();
    rec('DL-add', s.text === 'Long draft with the words', JSON.stringify(s));
    pput('Yesterday was fine'); await sleep(100); window.PenumbraJournal.compose('Yes'); await sleep(300); s = pnl();
    rec('DL-add-part', s.text === 'Yesterday was fine Yes', JSON.stringify(s));
  };

  // ...a file's document type and dates
  S.draftfile = async function () {
    window.Penumbra.journalDocTypesSet([{ name: 'Award letter', group: 'Awards', months: 12 }, { name: 'Quote', group: '' }]);
    function row(c) { return c.querySelector('.journal-attach-selected .journal-docrow'); }
    var day = window.Penumbra.dayBox;   // (2026-12-24, daybox) its dates are typed as on paper
    function doc(c) { var r = row(c); if (!r) return 'no row'; var s = r.querySelector('.journal-doc-type'); return [s.options[s.selectedIndex].getAttribute('data-name') || 'None', day.get(r.querySelector('.journal-doc-date')), day.get(r.querySelector('.journal-doc-exp')), r.querySelector('.journal-doc-hint').textContent].join(' | '); }
    function choose(c, name) { var s = row(c).querySelector('.journal-doc-type'); for (var i = 0; i < s.options.length; i++) if (s.options[i].getAttribute('data-name') === name) s.selectedIndex = i; change(s); }
    function date(c, cls, v) { var e = row(c).querySelector(cls); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
    var c = await openCard(rk(0)); put(c, 'See attached'); pick(c, 'award.pdf'); choose(c, 'Award letter'); date(c, '.journal-doc-date', '3/1/2026');
    var was = doc(c); await shut();
    c = await openCard(rk(0));
    rec('DF-doc', was === 'Award letter | 2026-03-01 | 2027-03-01 | Expires 1 year after its date.' && fname(c) === 'award.pdf' && doc(c) === was, 'left ' + was + '; back ' + doc(c) + ', file ' + fname(c));
    date(c, '.journal-doc-exp', '1/1/2028'); was = doc(c); await shut();
    c = await openCard(rk(0));
    rec('DF-doc-typed', was === 'Award letter | 2026-03-01 | 2028-01-01 | ' && doc(c) === was, 'left ' + was + '; back ' + doc(c));
    hold(true); var n = await send(c), b = held[n].body;
    await shut(); await no(n, 500, { status: 'error', message: 'The server is busy.' });
    c = await openCard(rk(0)); n = await send(c); b = held[n].body;
    rec('DF-doc-post', b.doc_type === 'Award letter' && b.doc_group === 'Awards' && b.doc_date === '2026-03-01' && b.expires_on === '2028-01-01' && b.attachment && b.attachment.name === 'award.pdf', 'after a failed post, sent again: ' + [b.doc_type, b.doc_group, b.doc_date, b.expires_on].join(' | '));
    await ok(n); await shut();
    // its type taken off the report's list meanwhile: the expiry it gave stays
    c = await openCard(rk(0)); put(c, 'Another'); pick(c, 'b.pdf'); choose(c, 'Award letter'); date(c, '.journal-doc-date', '05/01/2026'); await shut();
    window.Penumbra.journalDocTypesSet([{ name: 'Quote', group: '' }]);
    c = await openCard(rk(0));
    rec('DF-doc-gone', doc(c) === 'Award letter | 2026-05-01 | 2027-05-01 | ', doc(c));
  };

  // ---- a second note written while the first is still posting ---------------------------------------------------
  S.draftpost = async function () {
    hold(true);
    var c = await openCard(rk(0)), n;
    put(c, 'First note'); pick(c, 'big.pdf'); n = await send(c);
    put(c, 'Typed under it'); await shut(); await ok(n);
    c = await openCard(rk(0));
    rec('DK-under', tx(c) === 'Typed under it' && fname(c) === '' && listed(c, 'First note'), 'typed under a note still posting, closed, it landed: ' + say(c));
    put(c, ''); await shut();
    c = await openCard(rk(1)); put(c, 'Second row, first note'); n = await send(c); await shut();
    c = await openCard(rk(1)); var again = tx(c); put(c, 'Second note, half written'); await shut(); await ok(n);
    c = await openCard(rk(1));
    rec('DK-second', again === '' && tx(c) === 'Second note, half written' && listed(c, 'Second row, first note'), 'opened again it was ' + JSON.stringify(again) + '; written, closed, the first landed: ' + say(c));
    put(c, ''); await shut();
    c = await openCard(rk(4)); put(c, 'Slow one'); n = await send(c); await shut();
    c = await openCard(rk(4)); var before = listed(c, 'Slow one'); await ok(n);
    rec('DK-list', !before && listed(c, 'Slow one') && /1 note/.test(c.querySelector('.journal-rownote-railmeta').textContent) && c.isConnected, 'the card opened again lists it: before ' + before + ', after ' + listed(c, 'Slow one'));
    await shut();
    c = await openCard(rk(5)); put(c, 'For the panel'); n = await send(c); await shut(); await openPanel();
    var inPanel = function () { return document.getElementById('journalNotesList').textContent.indexOf('For the panel') >= 0; }; before = inPanel(); await ok(n); await sleep(200);
    rec('DK-panel', !before && inPanel(), 'the Journal panel open meanwhile lists it: before ' + before + ', after ' + inPanel());
    await shutPanel();
    c = await openCard(rk(7)); await tick(c, true); put(c, 'Private first'); n = await send(c); put(c, 'Private second'); await shut(); await prefOff(1); await ok(n);
    c = await openCard(rk(7));
    rec('DK-priv', tx(c) === 'Private second' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    put(c, ''); await tick(c, false);
    // a file picked while a private note posts
    pb(c).checked = true; put(c, 'Private third'); n = await send(c); pick(c, 'after.pdf'); await ok(n);
    rec('DK-filesince', fname(c) === 'after.pdf' && pb(c).checked && /The file you picked since is still attached, with Private ticked/.test(stat(c)) && tx(c) === '', say(c));
    unpick(c); await tick(c, false); await shut();
    var a = drawInline(rk(8)); await inlineAdd(a); put(a, 'Inline one'); n = await send(a); pick(a, 'inline.pdf'); await ok(n);
    rec('DK-inline', !!a.querySelector('.journal-rownote-input') && fname(a) === 'inline.pdf' && /still attached/.test(stat(a)), 'the box in the card stays open on the file picked since: ' + say(a));
  };

  // ...and the first one fails
  S.draftfail = async function () {
    hold(true);
    var busy = { status: 'error', message: 'The journal is busy just now.' }, c = await openCard(rk(0)), n;
    await tick(c, true); put(c, 'Private, refused'); n = await send(c); await shut(); await prefOff(1); await no(n, 500, busy);
    var t = toast();
    c = await openCard(rk(0));
    rec('DX-priv', tx(c) === 'Private, refused' && pb(c).checked && ln(c) === 'Only you will see this.' && /NOT SAVED/.test(t) && /kept as a draft/.test(t), say(c) + ', toast ' + JSON.stringify(t));
    put(c, ''); await tick(c, false); await shut();
    c = await openCard(rk(1)); put(c, 'First note'); pick(c, 'big.pdf'); n = await send(c); await shut();
    c = await openCard(rk(1)); put(c, 'Second note, half written'); await shut(); await no(n, 500, busy);
    c = await openCard(rk(1));
    rec('DX-both', tx(c) === 'First note\nSecond note, half written' && fname(c) === 'big.pdf' && !stat(c), 'the refused one, the newer one under it: ' + say(c));
    n = await send(c); await ok(n); await shut();
    c = await openCard(rk(1));
    rec('DX-both-next', held[n].body.note_text === 'First note\nSecond note, half written' && held[n].body.attachment && !tx(c) && !fname(c) && !stat(c), JSON.stringify(held[n].body) + '; opened again: ' + say(c));
    put(c, ''); await shut();
    // the card opened again stands empty: it goes back in there
    c = await openCard(rk(4)); put(c, 'Straight back'); n = await send(c); await shut(); c = await openCard(rk(4)); await no(n, 500, busy); t = toast();
    rec('DX-back', tx(c) === 'Straight back' && stat(c) === 'What was not saved is back in this box.' && /NOT SAVED: The journal is busy just now\. Your note is back in the row's box, which is open\./.test(t), say(c) + ', toast ' + JSON.stringify(t));
    put(c, ''); await shut();
    // ...or holds another note already: the refused one goes above it
    c = await openCard(rk(5)); put(c, 'One'); n = await send(c); await shut(); c = await openCard(rk(5)); put(c, 'Two'); await no(n, 500, busy); t = toast();
    rec('DX-open', tx(c) === 'One\nTwo' && stat(c) === 'What was not saved is back in this box.' && /back in the row's box, which is open/.test(t), say(c) + ', toast ' + JSON.stringify(t));
    n = await send(c); await ok(n); await shut(); c = await openCard(rk(5));
    rec('DX-open-next', held[n].body.note_text === 'One\nTwo' && !tx(c) && !stat(c), JSON.stringify(held[n].body.note_text) + ', then ' + say(c));
    put(c, ''); await shut();
    // typed under it in the same box: one note again, with its file
    c = await openCard(rk(7)); put(c, 'Part one'); pick(c, 'part.pdf'); n = await send(c); put(c, 'Part one and part two'); await shut(); await no(n, 500, busy); c = await openCard(rk(7));
    rec('DX-merge', tx(c) === 'Part one and part two' && fname(c) === 'part.pdf' && !/Another/.test(stat(c)), say(c));
    put(c, ''); unpick(c); await shut();
    // ...also a short one, typed on in the same box
    c = await openCard(rk(8)); put(c, 'Yes'); pick(c, 'yes.pdf'); n = await send(c); put(c, 'Yesterday was fine'); await shut(); await no(n, 500, busy);
    c = await openCard(rk(8)); var d1 = tx(c) + ' + ' + fname(c); n = await send(c); await ok(n); await shut(); c = await openCard(rk(8));
    rec('DX-part', d1 === 'Yes\nYesterday was fine + yes.pdf' && !tx(c) && fname(c) === '', 'first ' + JSON.stringify(d1) + ', then ' + say(c));
    put(c, ''); await shut();
    // a refused reply comes back a reply
    c = await openCard(K3, true); clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(60); put(c, 'Refused reply'); n = await send(c); await shut(); await no(n, 500, busy); c = await openCard(K3, true);
    rec('DX-reply', tx(c) === 'Refused reply' && ln(c) === 'Replying in a private thread: you, Pat Doe.' && /Replying to/.test(c.querySelector('.journal-rownote-reply-banner').textContent), say(c));
    // sent for everyone, Private ticked on second thoughts while it was on its way
    await shut(); c = await openCard(rk(11)); put(c, 'Second thoughts'); n = await send(c); await tick(c, true); await shut(); await prefOff(1); await no(n, 500, busy);
    c = await openCard(rk(11));
    rec('DX-ticked', !held[n].body['private'] && tx(c) === 'Second thoughts' && pb(c).checked && ln(c) === 'Only you will see this.', 'ticked while it posted, closed, refused, opened again: ' + say(c));
  };

  // ...an edit, with another note put aside under it
  S.draftedit = async function () {
    hold(true);
    var c = await openCard(K3, true), n, t;
    function edit(id) { clickEl(item(id).querySelector('.journal-rownote-edit-btn')); }
    function ban(c) { return c.querySelector('.journal-rownote-reply-banner').textContent; }
    pb(c).checked = true; put(c, 'Put aside'); edit('905'); await sleep(80); put(c, 'Edited text'); n = await send(c); await shut(); await no(n, 500, { message: 'busy' });
    c = await openCard(K3, true);
    rec('DE-back', /Editing your note/.test(ban(c)) && tx(c) === 'Edited text' && postBtn(c).textContent === 'Save', ban(c) + ' ' + say(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(80);
    rec('DE-under', tx(c) === 'Put aside' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    // refused for good with the card open: the edited text stays, what was put aside is above it again
    pick(c, 'aside.pdf'); edit('905'); await sleep(80); put(c, 'Edited again'); n = await send(c); await no(n, 409, { code: 'not_latest', message: 'Someone has written on this row since.' });
    rec('DE-refused', tx(c) === 'Put aside\nEdited again' && fname(c) === 'aside.pdf' && pb(c).checked && stat(c) === 'Someone has written on this row since. What you had written before the edit is above it. The file you had picked before the edit is with it.', say(c));
    n = await send(c); await ok(n); await shut(); c = await openCard(K3, true);
    rec('DE-refused-next', held[n].body.note_text === 'Put aside\nEdited again' && +held[n].body['private'] === 1 && !tx(c) && !fname(c), JSON.stringify(held[n].body) + ', then ' + say(c));
    // a private note deleted while its edit saved, the card closed: a private new note
    edit('902'); await sleep(80); put(c, 'Secret, edited'); n = await send(c); await shut(); await prefOff(1); await no(n, 404, { message: 'Note not found' }); t = toast();
    c = await openCard(K3, true);
    rec('DE-gone', tx(c) === 'Secret, edited' && pb(c).checked && stat(c) === 'Your edit was not saved. It was private, so Private is ticked for your text: check who will see it before you post.', say(c) + ', toast ' + JSON.stringify(t));
    n = await send(c); await ok(n); await shut(); c = await openCard(K3, true); put(c, ''); unpick(c); await tick(c, false); await shut();
    // an edit that lands with the card opened again: the note as it reads now
    c = await openCard(K3, true); edit('905'); await sleep(80); put(c, 'Lands late'); n = await send(c); await shut(); c = await openCard(K3, true); await ok(n);
    rec('DE-open', item('905').textContent.indexOf('Lands late') >= 0, item('905').textContent.slice(0, 80));
    // ...one that fails with the card opened again and empty: back in it, still an edit
    edit('905'); await sleep(80); put(c, 'Try me again'); n = await send(c); await shut(); c = await openCard(K3, true); var e0 = tx(c); await no(n, 500, { message: 'busy' }); t = toast();
    rec('DE-in-box', e0 === '' && /Editing your note/.test(ban(c)) && tx(c) === 'Try me again' && postBtn(c).textContent === 'Save' && /Your edit is open again in the row's card: Save to try again\./.test(t), ban(c) + ' ' + say(c) + ', toast ' + JSON.stringify(t.slice(-160)));
  };

  // ---- who is emailed: what the server does (manage_journal.php), in the card and the panel -------------------------
  S.mailwords = async function () {
    var base = jQuery.ajax;
    jQuery.ajax = function (a) {
      if (a && /action=check_access/.test(String(a.url))) { var d = jQuery.Deferred(); setTimeout(function () { d.resolve({ status: 'success', results: { nora: { authorized: false, name: 'Nora Body' } } }); }, 10); return d.promise(); }
      return base.apply(this, arguments);
    };
    realAjax = null; hold(true);
    var NOBODY = [{ user: 'nora', authorized: false, emailed: false, skipped: 'no_access' }], LIMIT = 'Mention e-mails are limited to 60 an hour per person: 1 of the people mentioned here was not e-mailed. The note is saved.';
    var c = await openCard(rk(0)), n, w, pw;
    put(c, '@nora please confirm'); await until(function () { return !!c.querySelector('.journal-rownote-mentionwarn'); }, 2500); w = (c.querySelector('.journal-rownote-mentionwarn') || {}).textContent || '';
    n = await send(c); await ok(n, { mention_results: NOBODY });
    rec('MW-card', stat(c) === '1 of the mentioned people is not on the access list, so was not emailed and cannot open the report.', JSON.stringify(stat(c)));
    await shut(); c = await openCard(K3, true); clickEl(item('905').querySelector('.journal-rownote-edit-btn')); await sleep(80); put(c, 'Lee public note @nora @pat'); n = await send(c); await ok(n, { mention_results: NOBODY.concat([{ user: 'pat', authorized: true, emailed: false, skipped: 'mail_budget' }]), mail_notice: LIMIT });
    rec('MW-card-edit', stat(c) === 'Note updated. 1 newly mentioned person is not on the access list, so was not emailed and cannot open the report. ' + LIMIT, JSON.stringify(stat(c)));
    await shut(); await openPanel(); pput('@nora hello'); await until(function () { return $('#journalMentionWarning').is(':visible'); }, 2500); pw = $('#journalMentionWarning').text();
    var MW = '. They will not be emailed about this note, and the report will not open for them until the owner adds them.';
    rec('MW-same', w === 'Not on the access list: Nora Body' + MW && pw === 'Warning: Nora Body is not on this report\u2019s access list' + MW, 'card ' + JSON.stringify(w) + ', panel ' + JSON.stringify(pw));
    n = held.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return held.length > n; }, 2000); await ok(n, { mention_results: NOBODY }); await sleep(200);
    rec('MW-panel', pnl().status.indexOf('1 of the mentioned people is not on the access list, so was not emailed and cannot open the report.') >= 0, JSON.stringify(pnl().status));
    clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="802"] .journal-note-edit-btn')); await sleep(80); pput('Budget review @nora'); n = held.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return held.length > n; }, 2000);
    await ok(n, { mention_results: NOBODY, mail_notice: LIMIT }); await sleep(200);
    rec('MW-panel-edit', pnl().status.indexOf('Note updated. 1 newly mentioned person is not on the access list, so was not emailed and cannot open the report. ' + LIMIT) >= 0, JSON.stringify(pnl().status));
    await shutPanel();
    // the journal off, an editor's look at it
    window.Penumbra.journalAdminPeek = function () { return true; }; window.__J.notes = {}; window.__J.report = [];
    window.PenumbraJournal.open(); await until(function () { return !!document.querySelector('#journalNotesList .journal-empty') && /switched OFF/.test($('#journalNotesList').text()); }, 3000);
    var e = $('#journalNotesList').text();
    rec('MW-peek', /Anyone else you @mention is not emailed, and cannot open the journal until it is switched on\./.test(e) && !/by email/.test(e), JSON.stringify(e.slice(0, 330)));
    pput('@pat look at this'); await sleep(700);
    rec('MW-peek-strip', /Will notify:/.test($('#journalMentionStrip').text()) && /The journal is off: only administrators and this report's editors are emailed\./.test($('#journalMentionStrip').text()), JSON.stringify($('#journalMentionStrip').text()));
  };

  // ---- a private thread made visible to everyone while a reply to it is written: the first Post is refused and says so -------------
  // (expect_private: the privacy the reply was written for; the server answers 409 privacy_changed when the thread has the other)
  function flip(v) { window.__J.notes[K3].forEach(function (n) { if (n.ID === '902' || n.PARENT_ID === '902') n.IS_PRIVATE = v ? '1' : '0'; }); window.Penumbra.journalRowNotesChanged(); return sleep(300); }
  var FLIPPED = { status: 'error', code: 'privacy_changed', 'private': 0, message: 'x' };
  S.draftflip = async function () {
    hold(true);
    async function shutInline(p) { if (p.querySelector('.journal-rownote-input')) { clickEl(p.querySelector('.journal-rownote-reply-cancel')); await sleep(40); put(p, ''); await tick(p, false); await inlineCancel(p); } p.parentNode.remove(); }
    async function reply(c, id, t) { clickEl(c.querySelector('.journal-rownote-item[data-note-id="' + id + '"] .journal-rownote-reply-btn')); await sleep(80); put(c, t); await sleep(400); }
    var c = await openCard(K3, true), n, b, s;
    await reply(c, '902', 'Between us'); await flip(false); n = await send(c); b = held[n].body;
    rec('DV-ask', b.parent_id === '902' && b.expect_private === 1 && /visible to everyone now/.test(ln(c)), 'sent ' + JSON.stringify({ parent_id: b.parent_id, expect_private: b.expect_private }) + ', line ' + JSON.stringify(ln(c)));
    await no(n, 409, FLIPPED);
    rec('DV-said', tx(c) === 'Between us' && /^This thread was made visible to everyone since you started your reply, so nothing was posted\./.test(stat(c)) && /visible to everyone now/.test(ln(c)), say(c));
    n = await send(c); rec('DV-then', held[n].body.expect_private === 0 && held[n].body.parent_id === '902', 'the next Post sends expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    // the card closed in between; refused once, it is told
    await flip(true); c = await openCard(K3, true); await reply(c, '902', 'Kept for Pat'); await shut(); await flip(false);
    c = await openCard(K3, true); n = await send(c);
    rec('DV-kept', held[n].body.expect_private === 1, 'a kept reply: expect_private ' + held[n].body.expect_private);
    await no(n, 409, FLIPPED); await shut(); c = await openCard(K3, true); s = tx(c); n = await send(c);
    rec('DV-once', s === 'Kept for Pat' && held[n].body.expect_private === 0, 'closed and opened again: ' + JSON.stringify(s) + ', expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    // the card closed while it was on its way: the refusal is said on the page, and counts as told too
    await flip(true); c = await openCard(K3, true); await reply(c, '902', 'Closed over it'); n = await send(c); await shut(); await flip(false); await no(n, 409, FLIPPED); s = toast();
    c = await openCard(K3, true); b = say(c); n = await send(c);
    rec('DV-away', /NOT SAVED/.test(s) && /made visible to everyone since you started your reply/.test(s) && /Closed over it/.test(b) && held[n].body.parent_id === '902' && held[n].body.expect_private === 0, b + ', toast ' + JSON.stringify(s) + ', sent expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    // the reply dropped after a refusal: still a private text
    await flip(true); c = await openCard(K3, true); await reply(c, '902', 'Dropped after all'); await flip(false); n = await send(c); await no(n, 409, FLIPPED); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    rec('DV-cancel', tx(c) === 'Dropped after all' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    put(c, ''); await tick(c, false); await shut();
    // private again by then: nothing to ask; and a thread that was everyone's all along: one Post
    await flip(true); c = await openCard(K3, true); await reply(c, '902', 'There and back'); await flip(false); await flip(true); n = await send(c);
    rec('DV-back', held[n].body.expect_private === 1 && ln(c) === 'Replying in a private thread: you, Pat Doe.', 'expect_private ' + held[n].body.expect_private + ', line ' + JSON.stringify(ln(c)));
    await ok(n); await reply(c, '901', 'Plain answer'); n = await send(c);
    rec('DV-plain', held[n].body.expect_private === 0, 'expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    // the box in a card, and the Journal panel
    var a = drawInline(K3); await reply(a, '902', 'In the card'); await flip(false); n = await send(a);
    rec('DV-inline', held[n].body.parent_id === '902' && held[n].body.expect_private === 1 && /visible to everyone now/.test(ln(a)), 'expect_private ' + held[n].body.expect_private + ', ' + say(a));
    await no(n, 409, FLIPPED); await shutInline(a);
    // ...its card drawn no more while the reply is on its way: told once as well
    await flip(true); a = drawInline(K3); await reply(a, '902', 'Drawn away'); n = await send(a); s = a.parentNode; s.removeChild(a); window.Penumbra.journalInlineNotes.close(a, false); s.remove();
    await flip(false); await no(n, 409, FLIPPED); c = await openCard(K3, true); b = say(c); n = await send(c);
    rec('DV-drawn', /Drawn away/.test(b) && /visible to everyone now/.test(b) && held[n].body.parent_id === '902' && held[n].body.expect_private === 0, b + ', sent expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    await flip(true); await openPanel(); clickEl(document.querySelector('#journalNotesList .journal-note-reply-btn[data-reply-id="902"]')); pput('Panel: between us'); await sleep(500);
    await flip(false); window.PenumbraJournal.reload(); await sleep(400);
    async function ppost() { var i = held.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return held.length > i; }, 2000); return i; }
    n = await ppost(); s = pnl();
    rec('DV-panel', held[n].body.parent_id === '902' && held[n].body.expect_private === 1, 'expect_private ' + held[n].body.expect_private + ', ' + JSON.stringify(s));
    await no(n, 409, FLIPPED); await sleep(200); s = pnl();
    rec('DV-panel-said', s.text === 'Panel: between us' && /was made visible to everyone who can open the report since you started your reply/.test(s.status), JSON.stringify(s));
    n = await ppost(); rec('DV-panel-then', held[n].body.expect_private === 0, 'expect_private ' + held[n].body.expect_private); await ok(n);
  };

  // ---- the report saved under another ID while a note or an edit is on its way, and it fails: kept for the report on the page now ---
  S.draftswitch = async function () {
    hold(true);
    var busy = { status: 'error', message: 'busy' }, all = window.__J.notes, c, n, t;
    var MOVED = ' The page became another report while it was being sent (Save as Copy, or a new ID): Post adds it to the report shown now.', BACK = 'What was not saved is back in this box.';
    async function to(id) { window.__J.notes = {}; window.__J.counts = {}; window.Penumbra.journalSwitchReport(id); await until(function () { return !card(); }, 1500); await sleep(400); }
    c = await openCard(K3, true); clickEl(item('902').querySelector('.journal-rownote-reply-btn')); await sleep(80); put(c, 'For Pat, on the first report'); n = await send(c);
    await to('jrcopy'); await prefOff(1); c = await openCard(K3); await no(n, 500, busy); t = toast();
    rec('DS-open', tx(c) === 'For Pat, on the first report' && stat(c) === BACK && t.indexOf("NOT SAVED: busy Your note is back in the row's box, which is open." + MOVED) >= 0, say(c) + ', toast ' + JSON.stringify(t));
    rec('DS-private', pb(c).checked && !$(c).find('.journal-rownote-panel').data('replyTo') && ln(c) === 'Only you will see this.', 'its thread is not on the copy: a private new note: ' + say(c));
    put(c, ''); await tick(c, false); await shut();
    // no card open when it fails: what the page says is true
    c = await openCard(rk(0)); await tick(c, true); put(c, 'Written on jrcopy'); n = await send(c); await to('jrcopy2'); await prefOff(1); await no(n, 500, busy); t = toast(); c = await openCard(rk(0));
    rec('DS-shut', t.indexOf("NOT SAVED: busy Your note is kept as a draft: open the row's notes to post it again." + MOVED) >= 0 && tx(c) === 'Written on jrcopy' && pb(c).checked && !stat(c), say(c) + ', toast ' + JSON.stringify(t));
    put(c, ''); await tick(c, false); await shut();
    // an edit: its note stays with the first report
    window.__J.notes = all; window.__J.counts = {}; window.Penumbra.journalSwitchReport('jrthird'); await sleep(400);
    c = await openCard(K3, true); clickEl(item('905').querySelector('.journal-rownote-edit-btn')); await sleep(80); put(c, 'Edited on jrthird'); n = await send(c); await to('jrfourth'); c = await openCard(K3); await no(n, 500, busy); t = toast();
    rec('DS-edit', postBtn(c).textContent === 'Post' && tx(c) === 'Edited on jrthird' && stat(c) === BACK && t.indexOf("NOT SAVED: busy Your edited text is back in the row's box, which is open: Post adds it as a new note." + MOVED) >= 0 && !/save it again/.test(t.slice(-300)), say(c) + ', button ' + postBtn(c).textContent + ', toast ' + JSON.stringify(t));
  };

  // ---- an edit left open in the card details window, the window closed over it, and the row's note card opened --------------------
  S.drafthidden = async function () {
    var a = drawInline(K3), c, s;
    function edit() { clickEl(a.querySelector('.journal-rownote-item[data-note-id="905"] .journal-rownote-edit-btn')); return sleep(80); }
    await edit(); put(a, 'Half an edit'); hideDet(a); c = await openCard(K3, true); s = said(c); var b = isEdit(c, 'Half an edit') && stat(c) === 'Your edit was not saved when the card closed. It is here again: Save it, or cancel the edit.'; await shut(); a.parentNode.style.display = '';
    if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    rec('DW-edit', b && isEdit(a, 'Half an edit'), 'the note card had ' + s + '; the window open again: ' + said(a));
    if (a.querySelector('.journal-rownote-edit-cancel')) { clickEl(a.querySelector('.journal-rownote-edit-cancel')); await sleep(60); }
    if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    // ...with a note put aside under it
    await tick(a, true); put(a, 'Under the edit'); pick(a, 'under.pdf'); await edit(); put(a, 'Second half'); hideDet(a); await prefOff(1);
    c = await openCard(K3, true); s = said(c); b = isEdit(c, 'Second half'); await shut(); a.parentNode.style.display = '';
    if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    rec('DW-back', b && isEdit(a, 'Second half'), 'the note card had ' + s + '; the window open again: ' + said(a));
    if (a.querySelector('.journal-rownote-edit-cancel')) { clickEl(a.querySelector('.journal-rownote-edit-cancel')); await sleep(60); }
    if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    rec('DW-under', tx(a) === 'Under the edit' && fname(a) === 'under.pdf' && pb(a).checked, 'the edit cancelled: ' + say(a));
  };

  // ---- an edit on its way (2026-12-23, ntsweep) ----------------------------------------------------------------------------------------
  // A save that landed emptied the box over what was typed since; Reply clicked meanwhile took the edit's text with it when the save failed.
  function bnr(c) { var b = c.querySelector('.journal-rownote-reply-banner'); return b && getComputedStyle(b).display !== 'none' ? b.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function said(c) { return JSON.stringify(bnr(c)) + ' ' + say(c) + ', button ' + JSON.stringify(postBtn(c).textContent) + ', toast ' + JSON.stringify(toast().slice(-230)); }
  async function editIt(id, root) { clickEl((root || card()).querySelector('.journal-rownote-item[data-note-id="' + id + '"] .journal-rownote-edit-btn')); await sleep(80); }
  async function replyIt(id, root) { clickEl((root || card()).querySelector('.journal-rownote-item[data-note-id="' + id + '"] .journal-rownote-reply-btn')); await sleep(80); }
  function isEdit(c, t) { return /^Editing your note/.test(bnr(c)) && tx(c) === t && postBtn(c).textContent === 'Save'; }
  var STILL = 'What you typed since is still in the box: Save again.', LATER = 'What you typed into it since is kept: Edit on that note brings it back.';
  S.editsince = async function () {
    hold(true);
    var c = await openCard(K3, true), n, b, t;
    await editIt('905'); put(c, 'Edit one'); n = await send(c); put(c, 'Edit one and more'); await ok(n);
    t = item('905').textContent;
    rec('ES-land', isEdit(c, 'Edit one and more') && t.indexOf('Edit one') >= 0 && t.indexOf('and more') < 0 && stat(c) === 'Note updated. ' + STILL, said(c));
    n = await send(c); b = held[n].body; await ok(n);
    rec('ES-land-next', b.action === 'edit' && String(b.note_id) === '905' && b.note_text === 'Edit one and more' && tx(c) === '' && !bnr(c) && stat(c) === 'Note updated.' && item('905').textContent.indexOf('Edit one and more') >= 0,
        JSON.stringify(b) + ' ' + said(c));
    // the same words, a space more: nothing was typed since
    await editIt('905'); put(c, 'Edit two'); n = await send(c); put(c, 'Edit two  '); await ok(n);
    rec('ES-same', tx(c) === '' && !bnr(c) && stat(c) === 'Note updated.', said(c));
    // the card closed over the newer text; the save lands, then one fails
    await editIt('905'); put(c, 'Edit three'); n = await send(c); put(c, 'Edit three and more'); await shut(); await ok(n);
    c = await openCard(K3, true);
    rec('ES-closed', isEdit(c, 'Edit three and more') && item('905').textContent.indexOf('Edit three') >= 0, said(c));
    n = await send(c); b = held[n].body; await ok(n);
    rec('ES-closed-next', b.action === 'edit' && b.note_text === 'Edit three and more' && tx(c) === '' && !bnr(c), JSON.stringify(b) + ' ' + said(c));
    await editIt('905'); put(c, 'Edit four'); n = await send(c); put(c, 'Edit four and more'); await shut(); await no(n, 500, { message: 'busy' }); t = toast();
    c = await openCard(K3, true);
    rec('ES-closed-fail', /NOT SAVED: busy Your edit is kept: open the row's notes, and the card opens on it to save again\./.test(t) && isEdit(c, 'Edit four and more'), said(c) + ', toast then ' + JSON.stringify(t.slice(-170)));
    // more was typed while it was saved, and then the box was put back: to what the note read before is a change of what it reads now, to what was saved is none
    var off = async function () { clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); };
    await off(); await editIt('905'); b = tx(c); put(c, 'Edit seven'); n = await send(c); put(c, 'Edit seven and more'); await ok(n); put(c, b); await shut(); c = await openCard(K3, true);
    rec('ES-put-back', b !== '' && isEdit(c, b), JSON.stringify(b) + ' again: ' + said(c));
    if (bnr(c)) await off();
    await editIt('905'); put(c, 'Edit eight'); n = await send(c); put(c, 'Edit eight and more'); await ok(n); put(c, 'Edit eight'); await shut(); c = await openCard(K3, true);
    rec('ES-as-saved', !bnr(c) && tx(c) === '' && stat(c) === '', said(c));
  };
  S.editreply = async function () {
    hold(true);
    var c = await openCard(K3, true), n, t;
    await editIt('905'); put(c, 'Edit five'); n = await send(c); await replyIt('901'); put(c, 'My answer'); await ok(n);
    rec('ES-reply', /^Replying to/.test(bnr(c)) && tx(c) === 'My answer' && stat(c) === 'Note updated.' && item('905').textContent.indexOf('Edit five') >= 0, said(c));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); put(c, ''); await sleep(60);
    // ...and the save fails: said, and the edit waits for the box to be free
    await editIt('905'); put(c, 'Edit six'); n = await send(c); await replyIt('901'); put(c, 'My answer'); await no(n, 500, { message: 'busy' }); t = toast();
    rec('ES-reply-fail', /^Replying to/.test(bnr(c)) && tx(c) === 'My answer' && stat(c) === '' && t.indexOf('NOT SAVED: busy Your edit is kept: Edit on that note brings it back.') >= 0, said(c));
    n = await send(c); await ok(n); await shut(); c = await openCard(K3, true);
    rec('ES-reply-fail-next', held[n].body.note_text === 'My answer' && String(held[n].body.parent_id) === '901' && isEdit(c, 'Edit six'), JSON.stringify(held[n].body) + ' ' + said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    // ...refused for good: its text is a new note
    await editIt('905'); put(c, 'Edit seven'); n = await send(c); await replyIt('901'); put(c, 'My answer'); await no(n, 409, { code: 'not_latest', message: 'Someone replied since.' }); t = toast();
    rec('ES-reply-gone', tx(c) === 'My answer' && t.indexOf("NOT SAVED: Someone replied since. Your edited text is kept: close the row's notes and open them again to post it as a new note.") >= 0, said(c));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); put(c, ''); await sleep(60); await shut(); c = await openCard(K3, true);
    rec('ES-reply-gone-next', tx(c) === 'Edit seven' && !bnr(c) && postBtn(c).textContent !== 'Save', said(c));
    put(c, ''); await shut(); c = await openCard(K3, true);
    // ...typed since, then Reply: it landed without that
    await editIt('905'); put(c, 'Edit eight'); n = await send(c); put(c, 'Edit eight and more'); await replyIt('901'); await ok(n);
    rec('ES-reply-since', /^Replying to/.test(bnr(c)) && tx(c) === '' && stat(c) === 'Note updated. ' + LATER, said(c));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); await shut(); c = await openCard(K3, true);
    rec('ES-reply-since-next', isEdit(c, 'Edit eight and more') && item('905').textContent.indexOf('Edit eight') >= 0, said(c));
  };
  S.editinline = async function () {   // the box in a card of the card view: it folds after a save, not over newer text or a reply
    hold(true);
    var p = drawInline(K3), n;
    await editIt('905', p); put(p, 'Edit nine'); n = await send(p); put(p, 'Edit nine and more'); await ok(n);
    rec('ES-inline', !!p.querySelector('.journal-rownote-input') && isEdit(p, 'Edit nine and more') && stat(p) === 'Note updated. ' + STILL, p.querySelector('.journal-rownote-input') ? said(p) : 'folded: ' + stat(p));
    n = await send(p); await ok(n);
    rec('ES-inline-next', held[n].body.note_text === 'Edit nine and more' && !p.querySelector('.journal-rownote-input'), JSON.stringify(held[n].body));
    await editIt('905', p); put(p, 'Edit ten'); n = await send(p); await replyIt('901', p); put(p, 'Inline answer'); await ok(n);
    rec('ES-inline-reply', !!p.querySelector('.journal-rownote-input') && tx(p) === 'Inline answer' && /^Replying to/.test(bnr(p)), p.querySelector('.journal-rownote-input') ? said(p) : 'folded: ' + stat(p));
    // its card is drawn no more while the save is on its way (penumbra_cards.js landNotes): the newer text waits with the row
    put(p, ''); await inlineCancel(p); p.parentNode.parentNode.removeChild(p.parentNode); p = drawInline(K3);
    await editIt('905', p); put(p, 'Edit eleven'); n = await send(p); put(p, 'Edit eleven and more'); p.parentNode.parentNode.removeChild(p.parentNode); window.Penumbra.journalInlineNotes.close(p, false); await ok(n);
    var c = await openCard(K3, true);
    rec('ES-inline-gone', isEdit(c, 'Edit eleven and more') && item('905').textContent.indexOf('Edit eleven') >= 0, said(c));
  };
  // The line under a reply being written, when its author changes who sees that thread in the same card.
  S.flipline = async function () {
    var c = await openCard(K3, true), l0, l1;
    await replyIt('902'); put(c, 'Budget is short'); await sleep(80); l0 = ln(c);
    clickEl(item('902').querySelector('.journal-rownote-priv-btn'));
    await until(function () { var x = item('902'); return x && !x.classList.contains('is-private'); }, 3000); await sleep(200); l1 = ln(c);
    rec('FL-open', /private thread/.test(l0) && !/private thread/.test(l1) && tx(c) === 'Budget is short', JSON.stringify(l0) + '; made visible to everyone: ' + JSON.stringify(l1));
    put(c, 'Budget is short, more'); await sleep(700);
    rec('FL-typed', !/private thread/.test(ln(c)), JSON.stringify(ln(c)));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(80); put(c, ''); await tick(c, false);
    await replyIt('905'); put(c, 'For all'); await sleep(80); l0 = ln(c);
    clickEl(item('905').querySelector('.journal-rownote-priv-btn'));
    await until(function () { var x = item('905'); return x && x.classList.contains('is-private'); }, 3000); await sleep(200); l1 = ln(c);
    rec('FL-close', !l0 && /private thread/.test(l1), JSON.stringify(l0) + '; made private: ' + JSON.stringify(l1));
  };
  // ---- Save as Copy (journalSwitchReport): the page is the copy, its rows have no notes yet ----------------------------------------------
  async function toCopy(id, same) { if (!same) { window.__J.notes = {}; window.__J.counts = {}; window.__J.report = []; } window.Penumbra.journalSwitchReport(id); await sleep(400); }
  S.notecopy = async function () {
    hold(true);
    var c = await openCard(rk(0)), n;
    await tick(c, true); put(c, 'Kept note'); await shut(); await prefOff(1); await toCopy('jrcopy', true);
    c = await openCard(rk(0));
    rec('NY-kept', tx(c) === 'Kept note' && pb(c).checked && ln(c) === 'Only you will see this.', say(c));
    put(c, ''); await tick(c, false); await shut();
    c = await openCard(K3, true); await editIt('905'); put(c, 'Kept edit'); n = await send(c); await shut(); await no(n, 500, { message: 'busy' }); await toCopy('jrcopy2');
    c = await openCard(K3);
    rec('NY-edit', tx(c) === 'Kept edit' && !bnr(c) && postBtn(c).textContent !== 'Save', said(c));
    put(c, ''); await shut();
  };
  // ---- the Journal panel (2026-12-23, ntsweep): one box, and what an edit had put aside in it --------------------------------------------
  async function pedit(id) { clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-edit-btn')); await sleep(80); }
  async function preply(id) { clickEl(document.querySelector('#journalNotesList .journal-note-reply-btn[data-reply-id="' + id + '"]')); await sleep(80); }
  async function psend() { var k = held.length; clickEl(document.getElementById('journalPostBtn')); await until(function () { return held.length > k; }, 2000); return k; }
  function pban() { var b = document.getElementById('journalReplyBanner'); return b && getComputedStyle(b).display !== 'none' ? b.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function pbtn() { return document.getElementById('journalPostBtn').textContent; }
  function pfile(name, at) { var f = document.querySelector('#journalComposer .journal-attach-input'), dt = new DataTransfer(); dt.items.add(new File(['x'], name, { type: 'application/pdf', lastModified: at || 1700000000000 })); f.files = dt.files; $(f).trigger('change'); }
  function ps() { return JSON.stringify(pban()) + ' ' + JSON.stringify(pnl()) + ', button ' + JSON.stringify(pbtn()) + ', toast ' + JSON.stringify(toast().slice(-200)); }
  function pEdit(t) { return /^Editing your note/.test(pban()) && pnl().text === t && pbtn() === 'Save'; }
  var LATER2 = 'it comes back when the box is free, after the next post or when you open the journal again.';
  S.panelaside = async function () {
    hold(true); await openPanel(); var n, s, b, t;
    await ptick(true); pput('Put aside'); pfile('aside.pdf'); await sleep(60); await pedit('802'); pput('Budget one'); n = await psend(); localStorage.removeItem(KEYP);
    await no(n, 409, { code: 'not_latest', message: 'Someone has written since.' }); await sleep(300); s = pnl();
    rec('PA-refused', s.text === 'Put aside\nBudget one' && s.file === 'aside.pdf' && s.on && !pban() && pbtn() === 'Post Note'
        && s.status === 'Error: Someone has written since. Your text is still in the box: Post Note adds it as a new note. What you had written before the edit is above it. The file you had picked before the edit is with it.', ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(300); s = pnl();
    rec('PA-refused-post', b.action === 'add' && b.note_text === 'Put aside\nBudget one' && b.file_name === 'aside.pdf' && +b['private'] === 1, JSON.stringify(b));
    rec('PA-back', !s.text && !s.file && !pban(), ps());
    // an edit cancelled: what stood in the box before it is back
    await ptick(false); pput('Aside two'); await pedit('802'); pput('Budget two'); clickEl(document.querySelector('.journal-edit-cancel')); await sleep(60);
    rec('PA-edit-cancel', pnl().text === 'Aside two' && !pban(), ps());
    // the panel closed while the edit saved, and it failed: before the panel is opened again, and after
    await pedit('802'); pput('Budget three'); n = await psend(); await shutPanel(); await no(n, 500, { message: 'busy' }); t = toast(); await openPanel();
    rec('PA-closed-fail', /The edit of your note was not saved: busy It is still in the journal box\./.test(t) && pEdit('Budget three') && pnl().status === 'The edit of your note was not saved: busyYour edit is still in the box: Save it, or cancel the edit.', ps() + ', toast then ' + JSON.stringify(t.slice(-170)));
    n = await psend(); await shutPanel(); await openPanel(); b = ps(); s = pnl().status; await no(n, 500, { message: 'busy' });
    rec('PA-open-fail', s === '' && pEdit('Budget three') && /busy$/.test(pnl().status), 'its save still on the way: ' + b + '; then ' + ps());
    n = await psend(); await shutPanel(); await openPanel(); await ok(n); await sleep(300); s = pnl();
    rec('PA-closed-land', s.text === 'Aside two' && !pban() && pbtn() === 'Post Note' && /Budget three/.test(document.getElementById('journalNotesList').textContent), ps());
  };
  S.panelsince = async function () {
    hold(true); await openPanel(); var n, b, s, l, t;
    await pedit('802'); pput('Budget five'); n = await psend(); pput('Budget five and more'); await ok(n); await sleep(300); l = document.getElementById('journalNotesList').textContent;
    rec('PA-since', pEdit('Budget five and more') && /Budget five/.test(l) && !/and more/.test(l) && pnl().status === 'Note updated. What you typed since is still in the box: save it as well.', ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(300);
    rec('PA-since-next', b.action === 'edit' && b.note_text === 'Budget five and more' && pnl().text === '' && !pban(), JSON.stringify(b) + ' ' + ps());
    await pedit('802'); pput('Budget six'); n = await psend(); pput('Budget six and more'); await sleep(60); await shutPanel(); await ok(n); t = toast(); await openPanel(); await sleep(200);
    rec('PA-since-closed', pEdit('Budget six and more') && pnl().status === 'Your edit was not saved when the journal closed. It is still here: Save it, or cancel the edit.' && t.indexOf('Note updated. What you typed since is still in the box: save it as well.') >= 0, ps());
    clickEl(document.querySelector('.journal-edit-cancel')); await sleep(60);
    // Reply clicked while it saves: it fails, is refused for good, lands without the newer text
    await pedit('802'); pput('Budget seven'); n = await psend(); await preply('901'); pput('Answer'); await no(n, 500, { message: 'busy' }); await sleep(100); s = pnl();
    rec('PA-reply-fail', s.text === 'Answer' && /^Replying to/.test(pban()) && s.status === 'The edit of your note was not saved: busy Your edit is kept: Edit on that note brings it back.', ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(300);
    rec('PA-reply-fail-next', b.note_text === 'Answer' && String(b.parent_id) === '901' && pEdit('Budget seven') && /Your edit that was not saved is back in the box: Save it, or cancel the edit\.$/.test(pnl().status), JSON.stringify(b) + ' ' + ps());
    n = await psend(); await preply('901'); await no(n, 409, { code: 'not_latest', message: 'Someone has written since.' }); await sleep(300); s = pnl().status; clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60);
    rec('PA-reply-gone', s === 'The edit of your note was not saved: Someone has written since. Your edited text is kept: ' + LATER2 && pnl().text === 'Budget seven' && !pban() && pbtn() === 'Post Note' && pnl().status === 'Your edited text is back in the box: Post Note adds it as a new note.', JSON.stringify(s) + ' then ' + ps());
    pput(''); await sleep(60);
    await pedit('802'); pput('Budget eight'); n = await psend(); pput('Budget eight and more'); await preply('901'); await ok(n); await sleep(300); s = pnl();
    rec('PA-reply-since', s.text === '' && /^Replying to/.test(pban()) && s.status === 'Note updated. What you typed into it since is kept: Edit on that note brings it back.', ps());
    clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60);
    rec('PA-reply-since-next', pEdit('Budget eight and more') && pnl().status === 'Your edit that was not saved is back in the box: Save it, or cancel the edit.', ps());
  };
  S.panelcopy = async function () {   // Save as Copy with an edit open in the panel
    hold(true); await openPanel(); var n, b, k, w;
    await pedit('802'); pput('Budget nine');
    window.__J.notes = {}; window.__J.counts = {}; window.__J.report = []; window.Penumbra.journalSwitchReport('jrcopy');
    k = held.length; clickEl(document.getElementById('journalPostBtn')); w = pnl().status;   // read at once: the copy's notes are there a moment later
    rec('PC-early', held.length === k && w === 'The page is still reading the copy\u2019s notes. Try again in a moment.', held.length - k + ' sent, ' + JSON.stringify(w));
    await sleep(500);
    rec('PC-edit', !pban() && pnl().text === 'Budget nine' && pbtn() === 'Post Note' && pnl().status === 'This page is the copy now, and the note stays with the first report. Post Note adds your text here as a new note.', ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(200);
    rec('PC-post', b.action === 'add' && b.report_id === 'jrcopy' && b.note_text === 'Budget nine' && !b.note_id, JSON.stringify(b));
    // the same report under its other id: its note is still its note
    var id = document.querySelector('#journalNotesList .journal-note').getAttribute('data-note-id');
    await pedit(id); pput('Budget ten'); window.Penumbra.journalSwitchReport('jrother'); await sleep(500);
    rec('PC-same', pEdit('Budget ten'), ps());
    clickEl(document.querySelector('.journal-edit-cancel')); await sleep(60);
    // the list of the report just left, answered late: not the copy's
    var a0 = jQuery.ajax, late = null;
    jQuery.ajax = function (a) { if (!late && a && /action=list/.test(String(a.url || a))) { late = jQuery.Deferred(); return late.promise(); } return a0.apply(this, arguments); };
    window.PenumbraJournal.reload(); await sleep(60);
    window.__J.report = []; window.Penumbra.journalSwitchReport('jrthird'); await sleep(500);
    if (late) late.resolve({ status: 'success', installed: true, data: [{ ID: '4711', REPORT_ID: 7, SCOPE: 'report', ROW_KEY: null, NOTE_TEXT: 'Of the first report', CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', CREATED_AT: '2026-10-04 09:00:00', PARENT_ID: null }] }, 'success', { status: 200 });
    await sleep(100); jQuery.ajax = a0;
    rec('PC-list', !!late && document.getElementById('journalNotesList').textContent.indexOf('Of the first report') < 0, (late ? '' : 'no list was asked for; ') + JSON.stringify(document.getElementById('journalNotesList').textContent.slice(0, 160)));
  };

  // ---- the words typed into an edit that is not saved (2026-12-23, ntsweep): they went without a word when its box closed, or when Edit on
  // another note or Reply took the box -----------------------------------------------------------------------------------------------------
  S.editkept = async function () {
    hold(true);
    var c, n, b, s, t, a;
    window.__J.notes[K3].forEach(function (x) { if (x.ID === '905') { x.NOTE_TEXT = 'Ask @pat about it,\nthen file it'; x.MENTIONS = 'pat'; } });
    c = await openCard(K3, true); put(c, 'A new note, begun'); await editIt('905'); await shut(); c = await openCard(K3, true);
    rec('EK-untouched', tx(c) === 'A new note, begun' && !bnr(c) && !stat(c), said(c));
    await editIt('905'); put(c, 'Half an edit'); await shut(); c = await openCard(K3, true);
    rec('EK-back', isEdit(c, 'Half an edit') && stat(c) === 'Your edit was not saved when the card closed. It is here again: Save it, or cancel the edit.', said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); s = said(c); b = tx(c) === 'A new note, begun' && !bnr(c) && !stat(c); await shut(); c = await openCard(K3, true);
    rec('EK-cancel', b && tx(c) === 'A new note, begun' && !bnr(c) && !stat(c), s + ', opened again ' + said(c));
    await editIt('905'); put(c, 'Half an edit, two'); await shut(); c = await openCard(K3, true); n = await send(c); b = held[n].body; await ok(n); await shut(); c = await openCard(K3, true);
    rec('EK-saved', b.action === 'edit' && String(b.note_id) === '905' && b.note_text === 'Half an edit, two' && tx(c) === 'A new note, begun' && !bnr(c), JSON.stringify(b) + ' ' + said(c));
    put(c, ''); await editIt('905'); put(c, 'Half an edit, three'); await editIt('905');
    rec('EK-same', isEdit(c, 'Half an edit, three') && !stat(c), said(c));
    await editIt('902'); s = stat(c); b = /^Editing/.test(bnr(c)) && !!tx(c) && tx(c) !== 'Half an edit, three';
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); t = said(c); b = b && !bnr(c) && stat(c) === 'Something else you wrote here is not saved yet: it comes back when you open these notes again.'; await shut(); c = await openCard(K3, true);
    rec('EK-other', b && s === 'Your edit of the other note is not saved. It is kept: Edit on that note brings it back.' && isEdit(c, 'Half an edit, three'),
        JSON.stringify(s) + ', cancelled ' + t + ', opened again ' + said(c));
    await replyIt('901'); s = stat(c); b = /^Replying to/.test(bnr(c)) && tx(c) === ''; clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); await shut(); c = await openCard(K3, true);
    rec('EK-reply', b && s === 'Your edit is not saved. It is kept: Edit on that note brings it back.' && isEdit(c, 'Half an edit, three'),
        JSON.stringify(s) + ', opened again ' + said(c));
    await editIt('902'); s = tx(c); await editIt('905');
    rec('EK-now', s !== 'Half an edit, three' && isEdit(c, 'Half an edit, three') && stat(c) === 'Your edit that was not saved is back in the box: Save it, or cancel the edit.', JSON.stringify(s) + ', then ' + said(c));
    // the box in a card of the card view: folded, and its card drawn no more
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await shut();
    a = drawInline(K3); await editIt('905', a); put(a, 'Half an edit, four'); await inlineCancel(a); await inlineAdd(a);
    rec('EK-inline', isEdit(a, 'Half an edit, four'), said(a));
    clickEl(a.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await inlineCancel(a); await inlineAdd(a);
    rec('EK-inline-cancel', tx(a) === '' && !bnr(a) && !stat(a), said(a));
    await editIt('905', a); put(a, 'Half an edit, five'); s = a.parentNode; s.removeChild(a); window.Penumbra.journalInlineNotes.close(a, false); s.remove(); c = await openCard(K3, true);
    rec('EK-inline-gone', isEdit(c, 'Half an edit, five'), said(c));
    // its note deleted here: the edit goes with it, and one that is kept too
    await editIt('902'); put(c, 'Half another edit'); window.__J.notes[K3] = window.__J.notes[K3].filter(function (x) { return x.ID !== '905' && x.ID !== '902' && x.PARENT_ID !== '902'; });
    clickEl(item('905').querySelector('.journal-rownote-del')); clickEl(item('902').querySelector('.journal-rownote-del')); await until(function () { return !item('902'); }, 3000); await sleep(200);
    s = said(c); b = !bnr(c) && !tx(c) && stat(c) === 'Note deleted.'; await shut(); c = await openCard(K3, true);   // (2026-12-25, notebtns) the line says the delete, nothing of the edit
    rec('EK-deleted', b && !tx(c) && !bnr(c) && !stat(c), s + ', opened again ' + said(c));
  };
  // ---- an edit of a private note, its thread made visible to everyone meanwhile (2026-12-23, ntsweep): as a reply, refused once -----------
  var SEEN = 'This thread is visible to everyone now: everyone who can open the report will see your edit.';
  var UNSAVED = 'This thread was made visible to everyone since you began your edit, so it was not saved. Everyone who can open the report would see it: check before you save again.';
  function unread(v) { window.__J.notes[K3].forEach(function (n) { if (n.ID === '902' || n.PARENT_ID === '902') n.IS_PRIVATE = v ? '1' : '0'; }); }   // the page has not read it yet
  S.editflip = async function () {
    hold(true);
    var c = await openCard(K3, true), n, b, s, t;
    await editIt('902'); put(c, 'Budget: 40k'); s = ln(c); n = await send(c); b = held[n].body; await ok(n);
    rec('EF-still', b.action === 'edit' && b.expect_private === 1 && !s && stat(c) === 'Note updated.', JSON.stringify(b) + ' ' + JSON.stringify(s) + ' ' + said(c));
    await editIt('905'); put(c, 'Public words'); n = await send(c); b = held[n].body; await ok(n);
    rec('EF-public', b.action === 'edit' && !('expect_private' in b), JSON.stringify(b));
    await editIt('902'); put(c, 'Budget: 50k'); await flip(false);
    rec('EF-line', ln(c) === SEEN && isEdit(c, 'Budget: 50k'), said(c) + ', line ' + JSON.stringify(ln(c)));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await flip(true);
    await editIt('902'); put(c, 'Budget: 60k'); unread(false); n = await send(c); b = held[n].body; s = ln(c); await no(n, 409, FLIPPED);
    rec('EF-said', b.expect_private === 1 && !s && isEdit(c, 'Budget: 60k') && stat(c) === UNSAVED && ln(c) === SEEN, JSON.stringify(b) + ' ' + said(c) + ', line ' + JSON.stringify(ln(c)));
    n = await send(c); b = held[n].body; await ok(n);
    rec('EF-then', !('expect_private' in b) && b.note_text === 'Budget: 60k' && stat(c) === 'Note updated.' && !tx(c), JSON.stringify(b) + ' ' + said(c));
    // the card closed over it before it was saved, and again while it was on its way
    await flip(true); await editIt('902'); put(c, 'Budget: 70k'); await shut(); await flip(false); c = await openCard(K3, true); s = ln(c); n = await send(c); b = held[n].body; await shut(); await no(n, 409, FLIPPED); t = toast(); c = await openCard(K3, true);
    rec('EF-away', s === SEEN && b.expect_private === 1 && t.indexOf('NOT SAVED: ' + UNSAVED) >= 0 && isEdit(c, 'Budget: 70k') && ln(c) === SEEN, JSON.stringify(s) + ' ' + said(c) + ', line ' + JSON.stringify(ln(c)) + ', toast ' + JSON.stringify(t.slice(-330)));
    n = await send(c); b = held[n].body; await ok(n);
    rec('EF-away-then', !('expect_private' in b) && b.note_text === 'Budget: 70k', JSON.stringify(b));
  };
  // ---- the same in the Journal panel ----------------------------------------------------------------------------------------------------
  S.panelkept = async function () {
    hold(true); await openPanel(); var n, b, s, t;
    function cancel() { clickEl(document.querySelector('.journal-edit-cancel')); return sleep(60); }
    async function again() { await shutPanel(); await openPanel(); await sleep(250); }
    pput('Begun'); await pedit('802'); await again();
    rec('PK-untouched', pnl().text === 'Begun' && !pban() && pbtn() === 'Post Note' && !pnl().status, ps());
    await pedit('802'); pput('Half a budget'); await again();
    rec('PK-back', pEdit('Half a budget') && pnl().status === 'Your edit was not saved when the journal closed. It is still here: Save it, or cancel the edit.', ps());
    await pedit('905'); s = ps(); await cancel(); b = pnl().text === 'Begun' && !pban() && pnl().status === 'Something else you wrote here is not saved yet: ' + LATER2; t = ps(); pput(''); await again();
    rec('PK-under', b && pEdit('Half a budget'), s + ', cancelled ' + t + ', the note under it taken out ' + ps());
    pput('Half a budget, two'); await pedit('802');
    rec('PK-same', pEdit('Half a budget, two'), ps());
    await pedit('905'); s = pnl(); b = /^Editing/.test(pban()) && !!s.text && s.text !== 'Half a budget, two' && s.status === 'Your edit of the other note is not saved. It is kept: Edit on that note brings it back.'; await cancel();
    rec('PK-other', b && pEdit('Half a budget, two') && pnl().status === 'Your edit that was not saved is back in the box: Save it, or cancel the edit.', JSON.stringify(s) + ' then ' + ps());
    await preply('901'); s = pnl(); b = /^Replying to/.test(pban()) && !s.text && s.status === 'Your edit is not saved. It is kept: Edit on that note brings it back.'; clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60);
    rec('PK-reply', b && pEdit('Half a budget, two'), JSON.stringify(s) + ' then ' + ps());
    await pedit('905'); s = pnl(); await pedit('802');
    rec('PK-now', s.text !== 'Half a budget, two' && pEdit('Half a budget, two') && pnl().status === 'Your edit that was not saved is back in the box: Save it, or cancel the edit.', JSON.stringify(s) + ' then ' + ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(300);
    rec('PK-saved', b.action === 'edit' && String(b.note_id) === '802' && b.note_text === 'Half a budget, two' && !pnl().text && !pban(), JSON.stringify(b) + ' ' + ps());
    await pedit('905'); pput('Half an edit'); await pedit('802'); pput('Half a budget, three'); window.__J.report = window.__J.report.filter(function (x) { return String(x.ID) !== '802'; });
    clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="802"] .journal-note-delete')); await sleep(500);
    rec('PK-deleted', pEdit('Half an edit') && pnl().status === 'Note deleted. Your edit that was not saved is back in the box: Save it, or cancel the edit.', ps());
    await cancel();
  };
  S.panelflip = async function () {
    hold(true); window.__J.report.forEach(function (x) { if (String(x.ID) === '802') x.IS_PRIVATE = '1'; }); await openPanel(); var n, b, s;
    await pedit('902'); pput('Panel: 40k'); s = pnl().line; n = await psend(); b = held[n].body; await ok(n); await sleep(300);
    rec('PL-still', b.expect_private === 1 && !s && /^Note updated\./.test(pnl().status), JSON.stringify(b) + ' ' + JSON.stringify(s) + ' ' + ps());
    await pedit('902'); pput('Panel: 50k'); unread(false); n = await psend(); b = held[n].body; held[n].d.reject({ status: 409, responseJSON: FLIPPED, responseText: JSON.stringify(FLIPPED) }, 'error'); s = pnl();
    rec('PL-said', b.expect_private === 1 && pEdit('Panel: 50k') && s.status === UNSAVED && s.line === SEEN, JSON.stringify(b) + ' ' + ps());
    // at once, before the list is read again: the other private thread is still private
    var r = document.querySelector('#journalNotesList .journal-note-reply-btn[data-reply-id="802"]'), l; clickEl(r); l = pnl().line; clickEl(document.querySelector('.journal-reply-cancel')); await sleep(400);
    rec('PL-only', /private thread|Only you/.test(l) && pEdit('Panel: 50k'), JSON.stringify(l) + ' ' + ps());
    n = await psend(); b = held[n].body; await ok(n); await sleep(300);
    rec('PL-then', !('expect_private' in b) && b.note_text === 'Panel: 50k' && !pban(), JSON.stringify(b) + ' ' + ps());
    unread(true); window.PenumbraJournal.reload(); await sleep(400); await pedit('902'); pput('Panel: 60k'); unread(false); window.PenumbraJournal.reload(); await sleep(400);
    rec('PL-line', pnl().line === SEEN && pEdit('Panel: 60k'), ps());
    clickEl(document.querySelector('.journal-edit-cancel')); await sleep(60);
  };

  S.noready = async function () {
    var c = await openCard(K3, true);
    rec('PV-noready', !c.querySelector('.journal-rownote-private') && !c.querySelector('.journal-rownote-priv-btn'), 'no box, no flip until the column exists');
  };
  // ---- what was written for a private thread stays marked as that, through every way a box closes, fails and opens again (2026-12-24, ntsweep) --
  var NOWALL = 'This thread is visible to everyone now: everyone who can open the report will see your reply.';
  var FIRST = { code: 'not_latest', message: 'Someone has written since.' }, BUSY = { message: 'busy' }, GONE = 'Reply mode is off: the note you were replying to is gone.';
  async function noThread(ids) {   // somebody deletes these threads, and the page reads the notes again
    window.__J.notes[K3] = window.__J.notes[K3].filter(function (x) { return ids.indexOf(String(x.ID)) < 0 && ids.indexOf(String(x.PARENT_ID)) < 0; });
    window.Penumbra.journalRowNotesChanged(); await sleep(300);
  }
  async function wipe(c) { put(c, ''); await tick(c, false); await shut(); }
  S.flipkeeps = async function () {
    hold(true);
    var c = await openCard(K3, true), n, b, s;
    await replyIt('902'); put(c, 'Between us'); await sleep(1300); s = ln(c); await flip(false);   // (the box's own look at its mentions, which draws the line too, is over by then)
    rec('FK-line', s === 'Replying in a private thread: you, Pat Doe.' && ln(c) === NOWALL, JSON.stringify(s) + ', then ' + JSON.stringify(ln(c)));
    await editIt('905'); clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(80); s = ln(c); n = await send(c); b = held[n].body;
    rec('FK-edit', s === NOWALL && b.parent_id === '902' && b.expect_private === 1, 'an edit in between, cancelled: ' + JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
    await shut(); c = await openCard(K3, true); await no(n, 500, BUSY); s = said(c); b = tx(c) === 'Between us' && /^Replying to/.test(bnr(c)) && ln(c) === NOWALL; n = await send(c);
    rec('FK-back', b && held[n].body.expect_private === 1, 'the card open again when the Post failed: ' + s + ', sent expect_private ' + held[n].body.expect_private);
    await ok(n); await shut();
    // a plain note begun while it was on its way: both are one new note, private
    await flip(true); c = await openCard(K3, true); await replyIt('902'); put(c, 'For Pat'); await flip(false); n = await send(c); await shut();
    c = await openCard(K3, true); put(c, 'Plain'); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true);
    rec('FK-join', tx(c) === 'For Pat\nPlain' && !bnr(c) && pb(c).checked, said(c));
    await wipe(c);
    // an edit refused for good, over that reply
    await flip(true); c = await openCard(K3, true); await replyIt('902'); put(c, 'For Pat, two'); await flip(false); await editIt('905'); put(c, 'Edit words'); n = await send(c); await no(n, 409, FIRST);
    rec('FK-refused', tx(c) === 'For Pat, two\nEdit words' && !bnr(c) && pb(c).checked && /What you had written before the edit is above it\. It was private, so Private is ticked/.test(stat(c)), said(c));
    await wipe(c);
    // an edit asked about its thread once, then refused for good
    await flip(true); c = await openCard(K3, true); await editIt('902'); put(c, 'Budget: 40k'); unread(false); n = await send(c); await no(n, 409, FLIPPED); n = await send(c); await no(n, 409, FIRST);
    rec('FK-said', tx(c) === 'Budget: 40k' && !bnr(c) && pb(c).checked && /It was private, so Private is ticked/.test(stat(c)), said(c));
    await wipe(c);
    // ...and one whose note went while the card was closed, over a reply to a thread everyone reads: not into that thread
    var N0 = JSON.stringify(window.__J.notes[K3]);
    await flip(true); c = await openCard(K3, true); await replyIt('901'); put(c, 'Answer'); await editIt('902'); put(c, 'Budget: 50k'); unread(false); n = await send(c); await no(n, 409, FLIPPED); await shut();
    await noThread(['902']); c = await openCard(K3, true);
    rec('FK-deleted', tx(c) === 'Budget: 50k\nAnswer' && !bnr(c) && pb(c).checked, said(c));
    await wipe(c);
    // the thread made everyone's, then deleted, under the reply
    window.__J.notes[K3] = JSON.parse(N0); await flip(true); c = await openCard(K3, true); await replyIt('902'); put(c, 'For Pat, three'); await flip(false); await noThread(['902']);
    rec('FK-gone', tx(c) === 'For Pat, three' && !bnr(c) && pb(c).checked && stat(c) === GONE + ' Private is ticked, as that thread was: your note will post as a new private note.', said(c));
  };
  // the box in a card of the card view, and one left in a details window that was closed
  S.flipinline = async function () {
    hold(true);
    var a = drawInline(K3), b, c, n, s;
    await replyIt('902', a); put(a, 'In the card'); await flip(false); await inlineCancel(a); await inlineAdd(a); s = ln(a); n = await send(a);
    rec('FI-kept', s === NOWALL && held[n].body.parent_id === '902' && held[n].body.expect_private === 1, 'folded and opened again: ' + JSON.stringify(s) + ', sent expect_private ' + held[n].body.expect_private);
    await ok(n); if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    put(a, 'Kept'); await inlineCancel(a); window.Penumbra.journalInlineNotes.compose(a, 'from the menu'); await sleep(80);
    rec('FI-prefill', tx(a) === 'Kept from the menu', JSON.stringify(tx(a)));
    put(a, ''); await editIt('905', a); put(a, 'Half an edit'); hideDet(a); b = drawInline(K3); await inlineAdd(b);
    rec('FI-hidden', isEdit(b, 'Half an edit'), said(b));
    clickEl(b.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await inlineCancel(b); b.parentNode.remove();
    c = await openCard(K3, true); put(c, 'Kept too'); await shut(); c = await openCard(K3, true); window.Penumbra.noteCardPrefill('from the menu'); await sleep(60);
    rec('FI-card', tx(c) === 'Kept too from the menu', JSON.stringify(tx(c)));
    put(c, 'From the card'); n = await send(c); await shut(); a.parentNode.style.display = ''; await editIt('905', a); put(a, 'Half an edit, two'); hideDet(a);
    await no(n, 500, BUSY); s = toast();
    rec('FI-word', s.indexOf("NOT SAVED: busy") >= 0 && s.indexOf("kept as a draft: open the row's notes to post it again") >= 0, 'nobody sees that box: ' + JSON.stringify(s));
  };
  // a kept reply whose thread was deleted while its box was closed; and an edit refused with the card open again: the list shows why
  S.gonekept = async function () {
    hold(true);
    var c = await openCard(K3, true), a, n, s;
    await replyIt('905'); put(c, 'Answer'); await shut(); await noThread(['905']); c = await openCard(K3, true);
    rec('GK-card', tx(c) === 'Answer' && !bnr(c) && stat(c) === GONE, said(c));
    await editIt('902'); put(c, 'Edit nine'); n = await send(c); await shut(); c = await openCard(K3, true); s = !!item('971');
    window.__J.notes[K3].push({ ID: '971', REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K3, NOTE_TEXT: 'Pat wrote first', CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', CREATED_AT: '2026-10-05 10:00:00', PARENT_ID: null, IS_PRIVATE: '0' });
    await no(n, 409, FIRST); await sleep(200);
    rec('GK-list', !s && !!item('971') && /Edit nine/.test(tx(c)), said(c) + ', the note written first ' + (item('971') ? 'shows' : 'does not show'));
    await wipe(c);
    a = drawInline(K3); await replyIt('901', a); put(a, 'In the card'); await inlineCancel(a); await noThread(['901']); await inlineAdd(a);
    rec('GK-inline', tx(a) === 'In the card' && !bnr(a) && stat(a) === GONE, said(a));
  };
  // ---- Save as Copy: an edit on its way in a card that stays open over it, and a card opened again while the copy's notes are still read ------
  S.copyedit = async function () {
    hold(true);
    var a = drawInline(K3), n;
    await editIt('905', a); put(a, 'Kept edit'); n = await send(a); await toCopy('jrcopy'); await no(n, 500, BUSY); await sleep(100);
    rec('NY-inline', tx(a) === 'Kept edit' && !bnr(a) && postBtn(a).textContent === 'Post' && stat(a) === 'This page is the copy now, and the note stays with the first report. Post adds your text here as a new note.', said(a));
  };
  S.copyreply = async function () {
    hold(true);
    var c = await openCard(K3, true), aj = jQuery.ajax, s;
    await replyIt('905'); put(c, 'Answer'); await shut();
    jQuery.ajax = function (x) {   // the copy's notes take their time
      var me = this, as = arguments, d;
      if (!/action=row_notes(&|$)/.test(String((typeof x === 'string' ? x : (x || {}).url) || ''))) return aj.apply(me, as);
      d = jQuery.Deferred(); setTimeout(function () { aj.apply(me, as).then(d.resolve, d.reject); }, 900); return d.promise();
    };
    window.__J.notes = {}; window.__J.counts = {}; window.__J.report = [];
    window.Penumbra.journalSwitchReport('jrcopy'); c = await openCard(K3); s = said(c); await sleep(1300); jQuery.ajax = aj;
    rec('NY-early', /Answer/.test(s) && tx(c) === 'Answer' && !bnr(c) && stat(c) === GONE, s + ', then ' + said(c));
  };
  // ---- the Journal panel: a reply to a thread that was private when it was begun, a file alone as the reply, an edit on its way as Reply takes the box --
  S.panelreply = async function () {
    hold(true); await openPanel(); var n, b, s, l;
    async function seen(v) { unread(v); window.PenumbraJournal.reload(); await sleep(400); }
    await preply('902'); pput('Between us'); s = pnl().line; await seen(false); l = pnl().line; n = await psend(); b = held[n].body;
    rec('PR-line', s === 'Replying in a private thread: you, Pat Doe.' && l === NOWALL && b.parent_id === '902' && b.expect_private === 1, JSON.stringify([s, l]) + ', sent expect_private ' + b.expect_private);
    await no(n, 409, FLIPPED); l = pnl(); s = ps(); n = await psend(); b = held[n].body;
    rec('PR-once', l.text === 'Between us' && l.line === NOWALL && b.parent_id === '902' && b.expect_private === 0, s + ', sent expect_private ' + b.expect_private);
    await ok(n); await seen(true);
    // nothing but a file in the reply, and the note it answers is deleted
    await preply('902'); pfile('plan.pdf'); await sleep(60); n = await psend(); await no(n, 404, { code: 'parent_gone', message: 'gone' }); l = pnl();
    rec('PR-file', l.file === 'plan.pdf' && l.on && !pban() && l.status === 'The note you were replying to has been deleted, so your reply was not posted. Your file is still in the box: Post Note adds it as a new note. It was written for a private thread, so Private is ticked: check who will see it before you post.', ps());
    unpick(document.getElementById('journalComposer')); await ptick(false); await sleep(60);
    // ...and the panel finds that out by itself, when it reads its list again; so for a text whose thread everyone saw by then
    var N0 = JSON.stringify(window.__J.notes[K3]), no902 = async function () { window.__J.notes[K3] = window.__J.notes[K3].filter(function (x) { return String(x.ID) !== '902' && String(x.PARENT_ID) !== '902'; }); window.PenumbraJournal.reload(); await sleep(400); };
    await preply('902'); pfile('plan.pdf'); await sleep(60); await no902(); l = pnl(); s = ps();
    unpick(document.getElementById('journalComposer')); await ptick(false); window.__J.notes[K3] = JSON.parse(N0); await seen(true);
    await preply('902'); pput('For Pat'); await seen(false); await no902();
    rec('PR-gone', l.file === 'plan.pdf' && l.on && l.line === 'Only you will see this.' && pnl().text === 'For Pat' && pnl().on && !pban(), s + ' and ' + ps());
    pput(''); await ptick(false); window.__J.notes[K3] = JSON.parse(N0); await seen(true);
    // Reply while an edit is on its way, nothing typed since: it lands, and nothing is said to be kept
    await pedit('802'); pput('Budget eleven'); n = await psend(); await preply('901'); await ok(n); await sleep(200); l = pnl();
    rec('PR-sent', /^Replying to/.test(pban()) && !l.text && l.status === 'Note updated.' && window.__J.report.some(function (x) { return x.NOTE_TEXT === 'Budget eleven'; }), ps());
    clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60);
    // Save as Copy while an edit is on its way; it fails: the copy has no such note
    await pedit('802'); pput('Budget twelve'); n = await psend(); await toCopy('jrcopy'); await no(n, 500, { message: 'busy' }); await sleep(400); l = pnl();
    rec('PR-copy', l.text === 'Budget twelve' && !pban() && pbtn() === 'Post Note' && l.status === 'This page is the copy now, and the note stays with the first report. Post Note adds your text here as a new note.', ps());
  };
  // the reader makes the thread visible to everyone themself, in the panel: the reply or the edit they are writing in it is not refused for that
  S.panelmine = async function () {
    hold(true); await openPanel(); var n, b, s;
    function eye(id) { clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-priv-btn')); return sleep(500); }
    await preply('902'); pput('For all of you'); await eye('902'); s = pnl().line; n = await psend(); b = held[n].body;
    rec('PM-reply', s === NOWALL && b.parent_id === '902' && b.expect_private === 0, JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
    await ok(n); await eye('902'); await pedit('902'); pput('Budget: 60k'); await eye('902'); s = pnl().line; n = await psend(); b = held[n].body;
    rec('PM-edit', /everyone who can open the report will see your edit/.test(s) && b.expect_private === undefined, JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
    await ok(n);
  };
  // a note posted, edited, deleted or made private from a card while the Journal panel is open: the panel lists it
  S.panelagain = async function () {
    hold(true);
    var P = window.PenumbraJournal, m = 0, c = await openCard(K3, true), n, lb = document.getElementById('journalLightbox'), was = lb.style.display;
    async function did(name, want) { await sleep(250); rec('PG-' + name, m === want, name + ': the panel was asked to read its list ' + m + ' times, not ' + want); m = 0; }
    window.PenumbraJournal = $.extend({}, P, { reload: function () { m++; } });
    put(c, 'Shut'); n = await send(c); await ok(n); await did('shut', 0);
    lb.style.display = 'block';
    put(c, 'Open'); n = await send(c); await ok(n); await did('post', 1);
    await editIt('905'); put(c, 'Open edit'); n = await send(c); await ok(n); await did('edit', 1);
    clickEl(item('902').querySelector('.journal-rownote-priv-btn')); await did('flip', 1);
    clickEl(item('905').querySelector('.journal-rownote-del')); await did('delete', 1);
    lb.style.display = was; window.PenumbraJournal = P;
  };
  // ---- what the last readers found (2026-12-24, ntsweep) -------------------------------------------------------------------------------------
  // words handed over for a new note (a card's menu, Quick actions) while the box edits an old one: a new note's, and the edit waits
  var EDKEPT = 'Your edit is not saved. It is kept: Edit on that note brings it back.';
  S.newwords = async function () {
    hold(true);
    var a = drawInline(K3), J = window.Penumbra.journalInlineNotes, c, n, s, l;
    await editIt('905', a); put(a, 'Half an edit'); await inlineCancel(a); J.compose(a, 'call Ann'); await sleep(80); s = said(a); n = await send(a);
    rec('NW-inline', s.indexOf('call Ann') >= 0 && tx(a) === 'call Ann' && !bnr(a) && stat(a) !== undefined && held[n].body.action === 'add' && held[n].body.note_text === 'call Ann', s + ', sent as ' + held[n].body.action);
    rec('NW-said', s.indexOf(EDKEPT) >= 0, s);
    await ok(n); if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    if (!isEdit(a, 'Half an edit')) await editIt('905', a);
    rec('NW-back', isEdit(a, 'Half an edit'), said(a));
    clickEl(a.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    // an edit with nothing typed into it: it ends, and nothing is said of it
    await editIt('905', a); J.compose(a, 'call Ben'); await sleep(80);
    rec('NW-idle', tx(a) === 'call Ben' && !bnr(a) && !stat(a), said(a));
    put(a, ''); await inlineCancel(a); a.parentNode.remove();
    // the card: Quick actions hand over the words of the box with theirs after them
    c = await openCard(K3, true); await editIt('905'); put(c, 'Half an edit, two'); await shut(); c = await openCard(K3, true); l = isEdit(c, 'Half an edit, two');
    window.Penumbra.noteCardPrefill('Half an edit, two call Ann'); await sleep(80);
    rec('NW-card', l && tx(c) === 'call Ann' && !bnr(c) && stat(c) === EDKEPT, said(c));
    put(c, ''); await editIt('905'); s = said(c); clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await shut();
    rec('NW-card-back', s.indexOf('Half an edit, two') >= 0, s);
    // the Journal panel
    await openPanel(); await pedit('802'); pput('Budget: half'); window.PenumbraJournal.compose('call Ann'); await sleep(500); l = pnl(); s = ps(); n = await psend();
    rec('NW-panel', l.text === 'call Ann' && !pban() && l.status === EDKEPT && held[n].body.action === 'add', s + ', sent as ' + held[n].body.action);
    await ok(n); await sleep(300);
    rec('NW-panel-back', pnl().text === 'Budget: half' && /^Editing/.test(pban()), ps());
  };
  // words that begin as the edited note does reach the new note whole
  S.wordswhole = async function () {
    hold(true);
    var a = drawInline(K3), J = window.Penumbra.journalInlineNotes, l;
    await editIt('905', a); J.compose(a, 'Lee public note. Ask Ann'); await sleep(80);
    rec('WH-idle', tx(a) === 'Lee public note. Ask Ann' && !bnr(a) && !stat(a), 'an edit with nothing typed: ' + said(a));
    put(a, ''); await editIt('905', a); put(a, 'Call'); J.compose(a, 'Call Bob about it'); await sleep(80);
    rec('WH-typed', tx(a) === 'Call Bob about it' && !bnr(a) && stat(a) === EDKEPT, said(a));
    put(a, ''); await inlineCancel(a); a.parentNode.remove();
    await openPanel(); await pedit('802'); pput('Budget'); window.PenumbraJournal.compose('Budget for Ann'); await sleep(500); l = pnl();
    rec('WH-panel', l.text === 'Budget for Ann' && !pban() && l.status === EDKEPT, ps());
  };
  // words after an edit in the panel, a reply begun before it: with nothing in the reply they are a new note, with something they go on with it
  S.wordsreply = async function () {
    hold(true); await openPanel(); var n, b, s, l;
    async function free() { var x = document.querySelector('.journal-edit-cancel'); if (x) clickEl(x); await sleep(60); pput(''); x = document.querySelector('.journal-reply-cancel'); if (x) clickEl(x); await sleep(60); x = document.querySelector('.journal-edit-cancel'); if (x) clickEl(x); await sleep(60); pput(''); }
    await preply('901'); await pedit('802'); pput('Budget: half'); window.PenumbraJournal.compose('call Ann'); await sleep(500); s = ps(); n = await psend(); b = held[n].body;
    rec('WR-empty', b.action === 'add' && !b.parent_id && b.note_text === 'call Ann', s + ', sent ' + JSON.stringify(b));
    await ok(n); await sleep(200); await free();
    await preply('901'); pput('Yes, Pat'); await pedit('802'); pput('Budget: half'); window.PenumbraJournal.compose('call Ann'); await sleep(500);
    rec('WR-typed', pnl().text === 'Yes, Pat call Ann' && /^Replying to/.test(pban()), ps());
    await free();
    await pedit('802'); pput('Budget: half'); localStorage.setItem(KEYP, '{"jrfix":1}'); window.PenumbraJournal.compose('call Ann'); await sleep(500); l = pnl();
    rec('WR-private', l.text === 'call Ann' && l.on && l.line === 'Only you will see this.', 'Private remembered ticked meanwhile: ' + ps());
  };
  // private words used as a reply in a thread everyone sees: the line under the box says so, a post is not refused, Cancel ticks Private again
  var WASPRIV = 'What you wrote was going to be private. Everyone who can open the report will see it as a reply here: cancel the reply to keep it private.';
  S.replytold = async function () {
    hold(true);
    var c = await openCard(K3, true), n, b, s, t, l;
    await tick(c, true); put(c, 'My secret'); await replyIt('901'); s = ln(c); put(c, 'My secret, and more'); await sleep(1300); t = ln(c);   // (the box's own look at its mentions draws the line too)
    rec('RT-card', s === WASPRIV && t === WASPRIV, JSON.stringify([s, t]));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(80);
    rec('RT-card-cancel', pb(c).checked && ln(c) === 'Only you will see this.' && tx(c) === 'My secret, and more', said(c));
    await replyIt('901'); await shut(); c = await openCard(K3, true); s = ln(c); n = await send(c); b = held[n].body;
    rec('RT-card-post', s === WASPRIV && b.parent_id === '901' && b.expect_private === 0 && b.note_text === 'My secret, and more', 'closed and opened again: ' + JSON.stringify(s) + ', sent ' + JSON.stringify(b));
    await ok(n); await shut(); c = await openCard(K3, true);
    await tick(c, true); put(c, 'Another'); await replyIt('901'); s = ln(c); put(c, ''); await sleep(1300); t = ln(c); put(c, 'Yes, Pat'); await sleep(1300); l = ln(c);   // (the card looks at its box half a second after the last key)
    rec('RT-card-empty', s === WASPRIV && t === '' && l === '', 'the box emptied, an answer written: ' + JSON.stringify([s, t, l]));
    put(c, ''); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    // from a private thread to an open one
    await tick(c, false); await replyIt('902'); put(c, 'Between us'); await replyIt('901'); s = ln(c); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(80);
    rec('RT-card-thread', s === WASPRIV && pb(c).checked && ln(c) === 'Only you will see this.', JSON.stringify(s) + ', cancelled: ' + said(c));
    await wipe(c); localStorage.removeItem(KEYP);
    await openPanel(); await ptick(true); pput('My secret'); await preply('901'); s = pnl().line; clickEl(document.querySelector('.journal-reply-cancel')); await sleep(80); l = pnl();
    rec('RT-panel', s === WASPRIV && l.on && l.line === 'Only you will see this.' && l.status === 'Reply cancelled. Your text was going to be private, so Private is ticked for it: untick it to post it to everyone.', JSON.stringify(s) + ', cancelled: ' + ps());
    await preply('901'); n = await psend(); b = held[n].body;
    rec('RT-panel-post', b.parent_id === '901' && b.expect_private === 0, JSON.stringify(b));
    await ok(n); await ptick(true); pput('Another'); await preply('901'); s = pnl().line; pput(''); await sleep(400); t = pnl().line; pput('Yes, Pat'); await sleep(400); l = pnl().line;
    rec('RT-panel-empty', s === WASPRIV && t === '' && l === '', JSON.stringify([s, t, l]));
  };
  // private words that were on their way when Reply was pressed on a note everyone reads, and did not arrive: said under the box then, in the card and in the panel
  S.replylate = async function () {
    hold(true);
    var J = window.Penumbra.journalInlineNotes, N0 = JSON.stringify(window.__J.notes[K3]), c = await openCard(K3, true), a, n, u, b, s, t, l;
    await tick(c, true); put(c, 'My secret'); n = await send(c); await replyIt('901'); s = ln(c); await no(n, 500, BUSY); t = ln(c); u = await send(c); b = held[u].body;
    rec('RL-card', held[n].body['private'] === 1 && s === '' && t === WASPRIV && b.parent_id === '901' && b.expect_private === 0, 'on its way ' + JSON.stringify(s) + ', not saved ' + JSON.stringify(t) + ', sent again ' + JSON.stringify(b));
    await ok(u); await shut(); c = await openCard(K3, true); await tick(c, false);
    await replyIt('902'); put(c, 'Between us'); n = await send(c); await replyIt('901'); await no(n, 500, BUSY); t = ln(c); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(80);
    rec('RL-card-thread', t === WASPRIV && pb(c).checked && ln(c) === 'Only you will see this.', JSON.stringify(t) + ', cancelled: ' + said(c));
    put(c, 'Kept to myself'); n = await send(c); await replyIt('901'); await ok(n); await sleep(500);
    rec('RL-card-saved', !tx(c) && !ln(c) && /^Replying to/.test(bnr(c)), 'saved after all: ' + said(c));
    clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); await wipe(c);
    // two boxes of the row become one: the mark goes along
    a = drawInline(K3); J.compose(a, 'secret'); await sleep(60); await tick(a, true); await replyIt('901', a); s = ln(a);
    c = await openCard(K3, true); await replyIt('901'); put(c, 'open words'); t = ln(c); await inlineCancel(a); a.parentNode.remove(); await shut(); c = await openCard(K3, true);
    rec('RL-join', s === WASPRIV && t === '' && /secret/.test(tx(c)) && /open words/.test(tx(c)) && ln(c) === WASPRIV, JSON.stringify([s, t]) + ', one box: ' + said(c));
    put(c, ''); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); await wipe(c); localStorage.removeItem(KEYP);
    // the panel
    await openPanel(); await ptick(true); pput('My secret'); n = await psend(); await preply('901'); s = pnl().line; await no(n, 500, BUSY); t = pnl().line; u = await psend(); b = held[u].body;
    rec('RL-panel', s === '' && t === WASPRIV && b.parent_id === '901' && b.expect_private === 0, 'on its way ' + JSON.stringify(s) + ', not saved ' + JSON.stringify(t) + ', sent again ' + JSON.stringify(b));
    await ok(u); await sleep(200);
    await ptick(true); pput('My secret'); await pedit('802'); pput('Budget two'); n = await psend(); await preply('901'); l = pnl(); await ok(n); await sleep(200);
    rec('RL-panel-edit', l.text === 'My secret' && l.line === WASPRIV && pnl().line === WASPRIV, 'an edit on its way ' + JSON.stringify(l) + ', saved: ' + ps());
    clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60); pput(''); await ptick(false);
    pput('For all'); n = await psend(); await ptick(true); pput('For all, and a secret'); await preply('901'); s = pnl().line; await ok(n); await sleep(200);
    rec('RL-panel-since', s === WASPRIV && pnl().line === WASPRIV && pnl().text === 'For all, and a secret', JSON.stringify(s) + ', saved: ' + ps());
    // the note answered is deleted: the text was going to be private, its thread was not. The post finds it out, or the list read again
    n = await psend(); await no(n, 404, { code: 'parent_gone', message: 'gone' }); l = pnl();
    rec('RL-panel-refused', !pban() && l.on && /Post Note adds it as a new note\. It was going to be private, so Private is ticked: check who will see it before you post\.$/.test(l.status), ps());
    await preply('901');
    await noThread(['901']); if (window.PenumbraJournal.reload) window.PenumbraJournal.reload(); await sleep(400); l = pnl();
    rec('RL-panel-gone', !pban() && l.on && /It was going to be private, so Private is ticked for your text: check who will see it before you post\.$/.test(l.status), ps());
    window.__J.notes[K3] = JSON.parse(N0); window.Penumbra.journalRowNotesChanged(); await sleep(300); pput(''); await ptick(false); localStorage.removeItem(KEYP);
  };
  // the box's text replaced while it was sent, and what was sent is not saved: it is back above the new words. It was gone, the panel saying it was still there
  S.swapped = async function () {
    hold(true);
    var c = await openCard(K3, true), n, s, b, l;
    put(c, 'First words'); n = await send(c); put(c, 'Other words'); await no(n, 500, BUSY); s = said(c); b = tx(c);
    rec('SW-card', /^First words\s+Other words$/.test(b) && stat(c) === 'busy What was not saved is back in this box.', s);
    put(c, 'First words'); n = await send(c); put(c, 'First words, and more'); await no(n, 500, BUSY);
    rec('SW-card-more', tx(c) === 'First words, and more' && stat(c) === 'busy', 'only typed on: ' + said(c));
    put(c, 'First words'); n = await send(c); put(c, 'Other words'); await ok(n);
    rec('SW-card-saved', tx(c) === 'Other words' && !/back in this box/.test(stat(c)), 'saved: ' + said(c));
    put(c, 'With a file'); pick(c, 'a.pdf'); n = await send(c); pick(c, 'b.pdf'); await no(n, 500, BUSY);
    rec('SW-card-file', tx(c) === 'With a file' && fname(c) === 'b.pdf' && stat(c) === 'busy Its file "a.pdf" was taken out: attach it again.', said(c));
    // ...a note that was nothing but its file
    unpick(c); put(c, ''); await sleep(60); pick(c, 'a.pdf'); n = await send(c); pick(c, 'b.pdf'); await no(n, 500, BUSY);
    rec('SW-card-only', !tx(c) && fname(c) === 'b.pdf' && stat(c) === 'busy Its file "a.pdf" was taken out: attach it again.', said(c));
    unpick(c); await sleep(60); pick(c, 'a.pdf'); n = await send(c); unpick(c); await no(n, 500, BUSY);
    rec('SW-card-nofile', !tx(c) && !fname(c) && stat(c) === 'busy Its file "a.pdf" was taken out: attach it again.', 'its file taken out while it was sent: ' + said(c));
    unpick(c); await wipe(c); localStorage.removeItem(KEYP);
    await openPanel(); pput('First words'); n = await psend(); pput('Other words'); await no(n, 500, BUSY); l = pnl();
    rec('SW-panel', /^First words\s+Other words$/.test(l.text) && /busy What you sent is back in the box, above what you typed since\.$/.test(l.status), ps());
    pput(''); await ptick(true); pput('For me'); n = await psend(); pput('Other words'); await preply('901'); await no(n, 500, BUSY); l = pnl();
    rec('SW-panel-private', /^For me\s+Other words$/.test(l.text) && !pban() && l.on && l.line === 'Only you will see this.' && /The text is not a reply any more: Post Note adds it as a new note, with Private ticked\.$/.test(l.status), ps());
    pput(''); await ptick(false); pput('With a file'); pfile('a.pdf'); n = await psend(); pfile('b.pdf'); await no(n, 500, BUSY); l = pnl();
    rec('SW-panel-file', l.text === 'With a file' && l.file === 'b.pdf' && /busy Its file "a\.pdf" was taken out: attach it again\.$/.test(l.status), ps());
    unpick(document.getElementById('journalComposer')); pput(''); await sleep(60); pfile('a.pdf'); n = await psend(); pfile('b.pdf'); await no(n, 500, BUSY); l = pnl();
    rec('SW-panel-only', !l.text && l.file === 'b.pdf' && /busy Its file "a\.pdf" was taken out: attach it again\.$/.test(l.status), ps());
    unpick(document.getElementById('journalComposer')); pput('');
  };
  // (2026-12-24, the last note reader) a word put right while the text is sent, and the post fails: one text, as put right. An answer everyone reads stays one with Private
  // left ticked, a file taken out stays out and is named, the upload stopped by its own Cancel says what a post that failed says, and notes that cannot be read delete no
  // thread. The next note typed meanwhile is another text, however many words the two share
  S.putright = async function () {
    hold(true);
    var J = window.Penumbra.journalInlineNotes, c = await openCard(K3, true), n, s, b, l, u, aj, cp = document.getElementById('journalComposer');
    var ASK = 'Is it in the budget?', HANDS = 'The PI says it is in their hands now, so I will wait';
    var unread = function (o) { if (!/action=row_notes/.test(String((o || {}).url))) return aj.apply(this, arguments); var d = jQuery.Deferred(); setTimeout(function () { d.resolve({ status: 'error', message: 'x' }, 'success', { status: 200 }); }, 5); return d.promise(); };
    var stopUp = async function () { var x = function () { var e = document.querySelector('.pnb-upbar-cancel'); return e && !e.hidden ? e : null; }; await until(x, 4000); clickEl(x()); await sleep(300); };
    put(c, 'The budgt is due'); n = await send(c); put(c, 'The budget is due'); await no(n, 500, BUSY);
    rec('PR-card', tx(c) === 'The budget is due' && stat(c) === 'busy', said(c));
    put(c, 'Called Ann on Monday'); n = await send(c); put(c, 'Called Bob on Tuesday'); await no(n, 500, BUSY);
    rec('PR-card-other', /^Called Ann on Monday\s+Called Bob on Tuesday$/.test(tx(c)) && stat(c) === 'busy What was not saved is back in this box.', 'another text that begins and ends alike: ' + said(c));
    put(c, 'With a file'); pick(c, 'a.pdf'); n = await send(c); unpick(c); put(c, 'Other words'); await no(n, 500, BUSY);
    rec('PR-card-out', /^With a file\s+Other words$/.test(tx(c)) && !fname(c) && stat(c) === 'busy What was not saved is back in this box. Its file "a.pdf" was taken out: attach it again.', 'its file taken out as well: ' + said(c));
    put(c, ''); await sleep(60); put(c, ASK); n = await send(c); put(c, HANDS); await no(n, 500, BUSY);
    rec('PR-card-words', tx(c).replace(/\s+/g, ' ') === ASK + ' ' + HANDS && stat(c) === 'busy What was not saved is back in this box.', 'the next note, with its words in it: ' + said(c));
    put(c, ''); await sleep(60); await tick(c, true); await replyIt('901'); put(c, 'First words'); n = await send(c); put(c, 'Other words'); await no(n, 500, BUSY); s = said(c); l = bnr(c); u = await send(c); b = held[u].body;
    rec('PR-card-reply', /^Replying to/.test(l) && /^First words\s+Other words$/.test(b.note_text) && b.parent_id === '901' && b.expect_private === 0 && b['private'] === undefined, s + ', sent again ' + JSON.stringify(b));
    await ok(u); await sleep(200); await tick(c, true); put(c, 'My secret'); pick(c, 'a.pdf'); n = await send(c); await replyIt('901'); s = ln(c); await stopUp();
    rec('PR-card-cancel', s === '' && ln(c) === WASPRIV && fname(c) === 'a.pdf' && /^Sending the file was cancelled: nothing was posted\. Your note and its file are still here\./.test(stat(c)), 'on its way ' + JSON.stringify(s) + ', cancelled: ' + said(c));
    unpick(c); put(c, ''); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    // ...the words replaced by then: they come back as after a post that failed, and all of it is a private note again
    await tick(c, true); put(c, 'My secret'); pick(c, 'a.pdf'); n = await send(c); await replyIt('901'); put(c, 'Quite another thing'); s = ln(c); await stopUp();
    rec('PR-card-file', s === '' && !bnr(c) && pb(c).checked && ln(c) === 'Only you will see this.' && fname(c) === 'a.pdf' && tx(c).replace(/\s+/g, ' ') === 'My secret Quite another thing'
        && stat(c) === 'Sending the file was cancelled: nothing was posted. What was not saved is back in this box. The text is not a reply any more: Post adds it as a new note, with Private ticked.', 'on its way ' + JSON.stringify(s) + ', cancelled: ' + said(c));
    unpick(c); put(c, ''); await sleep(60); await tick(c, false);
    // ...its thread deleted, and Reply pressed on another note since: the box is no new note
    await replyIt('901'); put(c, 'An answer'); n = await send(c); await replyIt('902'); await no(n, 404, { code: 'parent_gone', message: 'gone' });
    rec('PR-card-gone', /^Replying to/.test(bnr(c)) && tx(c) === 'An answer' && stat(c) === 'The note you were replying to was deleted, so nothing was posted. Your text is still here.', said(c));
    put(c, ''); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60);
    // ...and the notes that could not be read since: the line goes by what was known of the thread
    aj = jQuery.ajax; await tick(c, true); put(c, 'My secret'); n = await send(c); await replyIt('901');
    jQuery.ajax = unread; window.Penumbra.loadJournalRowNotes(); await sleep(400); await no(n, 500, BUSY); s = JSON.stringify(window._penumbraRowNotes); l = ln(c); jQuery.ajax = aj;
    rec('PR-card-blind', s === '{}' && l === WASPRIV && /^Replying to/.test(bnr(c)), 'nothing could be read: ' + JSON.stringify(l) + ', ' + said(c));
    window.Penumbra.loadJournalRowNotes(); await sleep(400); put(c, ''); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); await tick(c, false);
    await wipe(c); c = drawInline(K3); await replyIt('901', c); put(c, 'An answer'); jQuery.ajax = unread;   // (a card's own box: it asks after each reading whether its thread is there)
    window.Penumbra.loadJournalRowNotes(); await sleep(400); J.adopt(c.parentNode); s = said(c); b = bnr(c); l = JSON.stringify(window._penumbraRowNotes); jQuery.ajax = aj; window.Penumbra.loadJournalRowNotes(); await sleep(400); J.adopt(c.parentNode);
    rec('PR-card-unread', l === '{}' && /^Replying to/.test(b) && /^Replying to/.test(bnr(c)) && tx(c) === 'An answer', 'not read: ' + s + ', read again: ' + said(c));
    put(c, ''); await inlineCancel(c); c.parentNode.remove(); localStorage.removeItem(KEYP);
    await openPanel(); cp = document.getElementById('journalComposer'); await ptick(false); pput('The budgt is due'); n = await psend(); pput('The budget is due'); await no(n, 500, BUSY); l = pnl();
    rec('PR-panel', l.text === 'The budget is due' && /busy$/.test(l.status), ps());
    pput('Called Ann on Monday'); n = await psend(); pput('Called Bob on Tuesday'); await no(n, 500, BUSY); l = pnl();
    rec('PR-panel-other', /^Called Ann on Monday\s+Called Bob on Tuesday$/.test(l.text) && /busy What you sent is back in the box, above what you typed since\.$/.test(l.status), ps());
    pput(''); pput(ASK); n = await psend(); pput(HANDS); await no(n, 500, BUSY); l = pnl();
    rec('PR-panel-words', l.text.replace(/\s+/g, ' ') === ASK + ' ' + HANDS && /busy What you sent is back in the box, above what you typed since\.$/.test(l.status), ps());
    pput('???'); n = await psend(); pput('??? What is this'); await no(n, 500, BUSY); l = pnl();
    rec('PR-panel-marks', l.text === '??? What is this' && /busy$/.test(l.status), ps());
    pput('With a file'); pfile('a.pdf'); n = await psend(); unpick(cp); pput('Other words'); await no(n, 500, BUSY); l = pnl();
    rec('PR-panel-out', /^With a file\s+Other words$/.test(l.text) && !l.file && /busy What you sent is back in the box, above what you typed since\. Its file "a\.pdf" was taken out: attach it again\.$/.test(l.status), ps());
    pput(''); await ptick(true); pput('My secret'); pfile('a.pdf'); n = await psend(); await preply('901'); pput('Quite another thing'); s = pnl().line; await stopUp(); l = pnl();
    rec('PR-panel-file', s === '' && !pban() && l.on && l.line === 'Only you will see this.' && l.file === 'a.pdf' && l.text.replace(/\s+/g, ' ') === 'My secret Quite another thing'
        && l.status === 'Sending the file was cancelled: nothing was posted. What you sent is back in the box, above what you typed since. The text is not a reply any more: Post Note adds it as a new note, with Private ticked.', 'on its way ' + JSON.stringify(s) + ', cancelled: ' + ps());
    unpick(cp); await sleep(60);
    pput(''); await ptick(true); pput('My secret'); pfile('a.pdf'); n = await psend(); await preply('901'); s = pnl().line; await stopUp(); l = pnl();
    rec('PR-panel-cancel', s === '' && l.line === WASPRIV && l.file === 'a.pdf' && /^Sending the file was cancelled: nothing was posted\. Your note and its file are still in the box\./.test(l.status), 'on its way ' + JSON.stringify(s) + ', cancelled: ' + ps());
    unpick(cp); clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60); pput(''); await ptick(false); localStorage.removeItem(KEYP);
  };
  // (2026-12-24, one more reader) notes that differ in a name, a number or their order are two notes; "No" does not begin "Not yet"; a card closed before the answer knows of the
  // private words; the file that was sent is named when it is not in the box, not when the same one was picked again; a message speaks of a text only where there is one
  S.lastwords = async function () {
    hold(true);
    var c = await openCard(K3, true), n, l, s, cp, BACK = 'busy What was not saved is back in this box.', GONE = { code: 'parent_gone', message: 'gone' }, A = 'Its file "a.pdf" was taken out: attach it again.', pr = [], w;
    for (w of [['Sent the form to Ann', 'Sent the form to Bob'], ['Ann has the form', 'The form Ann has is old'], ['The form is due 5/1', 'The form is due 5/12'], ['No', 'Not in the budget'], ['Due Mon', 'Due Monday, if Ann signs'], ['Paid $500 to Ann', 'Paid $600 to Ann']]) {
      put(c, w[0]); n = await send(c); put(c, w[1]); await no(n, 500, BUSY);
      if (tx(c).replace(/\s+/g, ' ') !== w.join(' ') || stat(c) !== BACK) pr.push(said(c));
      put(c, ''); await sleep(60);
    }
    rec('LW-card-two', !pr.length, pr.join(' | ') || 'a name, the order, a day, two short ones, an amount: both texts are there'); pr = [];
    for (w of [['Teh budget is due', 'The budget is due'], ['Called Ann yesterday abuot the form', 'Called Ann yesterday about the form.'], ['The PI has aproved it', 'The PI has approved it, at last']]) {
      put(c, w[0]); n = await send(c); put(c, w[1]); await no(n, 500, BUSY);
      if (tx(c) !== w[1] || stat(c) !== 'busy') pr.push(said(c));
      put(c, ''); await sleep(60);
    }
    rec('LW-card-one', !pr.length, pr.join(' | ') || 'typos put right: one text');
    put(c, 'Some words'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await no(n, 500, BUSY);
    rec('LW-card-taken', tx(c) === 'Some words' && !fname(c) && stat(c) === 'busy ' + A, 'its file taken out while it was sent: ' + said(c));
    pick(c, 'a.pdf'); n = await send(c); unpick(c); pick(c, 'a.pdf'); await no(n, 500, BUSY);
    rec('LW-card-again', tx(c) === 'Some words' && fname(c) === 'a.pdf' && stat(c) === 'busy', 'the same one picked again: ' + said(c));
    unpick(c); put(c, ''); await sleep(60);
    await tick(c, true); put(c, 'My secrt'); n = await send(c); await replyIt('901'); put(c, 'My secret'); await shut(); c = await openCard(K3, true); s = said(c); l = ln(c); await no(n, 500, BUSY);
    rec('LW-card-shut', l === WASPRIV && /^"Replying to[^"]*" text "My secret"/.test(s) && !bnr(c) && /My secret/.test(tx(c)) && pb(c).checked && ln(c) === 'Only you will see this.', 'closed and opened before the answer: ' + s + ', not saved: ' + said(c));
    if (bnr(c)) { clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); } await wipe(c); localStorage.removeItem(KEYP); c = await openCard(K3, true);
    await tick(c, true); put(c, 'My secrt'); n = await send(c); await replyIt('901'); put(c, 'My secret'); await shut(); await no(n, 500, BUSY); s = toast(); c = await openCard(K3, true);
    rec('LW-card-late', !bnr(c) && /My secret/.test(tx(c)) && pb(c).checked && ln(c) === 'Only you will see this.' && /not a reply any more: Post adds it as a new note, with Private ticked\./.test(s), 'closed, and not saved: ' + said(c));
    if (bnr(c)) { clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); } await wipe(c); localStorage.removeItem(KEYP); c = await openCard(K3, true); await tick(c, false);
    await replyIt('901'); put(c, 'An answer'); n = await send(c); await shut(); await no(n, 404, GONE); s = toast(); c = await openCard(K3, true);
    rec('LW-card-toast', /NOT SAVED: The note you were replying to was deleted, so nothing was posted\. Your note is kept as a draft: open the row's notes to post it again\./.test(s) && tx(c) === 'An answer', JSON.stringify(s.slice(-230)) + ', then ' + said(c));
    if (bnr(c)) { clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); } await wipe(c); localStorage.removeItem(KEYP);
    await openPanel(); cp = document.getElementById('journalComposer'); await ptick(false);
    pput('Some words'); pfile('a.pdf'); n = await psend(); unpick(cp); await no(n, 500, BUSY); l = pnl();
    rec('LW-panel-taken', l.text === 'Some words' && !l.file && l.status.slice(-(A.length + 5)) === 'busy ' + A, ps());
    pfile('a.pdf'); n = await psend(); unpick(cp); pfile('a.pdf'); await no(n, 500, BUSY); l = pnl();
    rec('LW-panel-again', l.text === 'Some words' && l.file === 'a.pdf' && /busy$/.test(l.status), ps());
    unpick(cp); pput('Sent the form to Ann'); n = await psend(); pput('Sent the form to Bob'); await no(n, 500, BUSY); l = pnl();
    rec('LW-panel-two', /^Sent the form to Ann\s+Sent the form to Bob$/.test(l.text) && /busy What you sent is back in the box, above what you typed since\.$/.test(l.status), ps());
    pput(''); await preply('901'); pput('An answer'); n = await psend(); await preply('902'); await no(n, 404, GONE); l = pnl();
    rec('LW-panel-gone', l.text === 'An answer' && !!pban() && /your reply was not posted\. Your text is still in the box\.$/.test(l.status), ps());
    clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60); pput(''); await ptick(false);
    await sleep(700);   // (what a panel said is a toast as well when it closes within 600 ms)
    pfile('a.pdf'); n = await psend(); unpick(cp); await shutPanel(); await no(n, 500, BUSY); s = toast();
    rec('LW-panel-toast', /busy/.test(s) && !/still in the journal box/.test(s), JSON.stringify(s.slice(-230)));
    await openPanel(); pput('Kept words'); n = await psend(); await shutPanel(); await no(n, 500, BUSY); s = toast();
    rec('LW-panel-toast-text', /Your note is still in the journal box: open the journal to post it again\./.test(s), JSON.stringify(s.slice(-230)));
    await openPanel(); pput(''); await sleep(60); localStorage.removeItem(KEYP);
  };
  // (2026-12-24) Whether a box still holds what was sent from it (js/main.js textStays): every word there and in its order, a typo put right, little put between; a note of a few
  // words opens the box. In doubt it is another text, and what was sent goes back above it
  S.samewords = async function () {
    var f = window.Penumbra.noteTextStays, bad = [];
    function all(id, same, l, why) { bad = l.filter(function (x) { return f(x[0], x[1]) !== same; }).map(function (x) { return JSON.stringify(x); }); rec(id, !bad.length, bad.join(' ; ') || why); }   // [the box now, what was sent]
    all('WW-same', true, [['Call Ann today', 'Call Ann today'], ['Call Ann today, please', 'Call Ann today'], ['The budget is due on Friday', 'Budget is due Friday'], ['Teh budget is due', 'The budget is due'],
      ["Dont forget Ann's form", "Don't forget Ann's form"], ['the budget of $1,250 is approved', 'The budget of $1250 is approved'], ['Send it to Jos\u00e9 by noon', 'Send it to Jose by noon'],
      ['Budget approved (by Ann), sent.', 'budget approved by ann sent'], ['The PI, Dr. Lee, approved the whole budget', 'The PI approved the whole budget'], ['??? What is this', '???'], ['\u4e88\u7b97\u306f\u627f\u8a8d\u6e08\u307f\u3067\u3059', '\u4e88\u7b97\u306f\u627f\u8a8d']],
      'more typed, an article, marks, capitals, accents, commas in a number, a few words between');
    all('WW-typo', true, [['Call Ann about the budget', 'Call Ann about the budegt'], ['Call Ann about the budget', 'Call Ann about the budgt'], ['Call Ann about the budget', 'Call Ann about the budgeet'], ['Call Ann about the budget', 'Call Ann about the budgat'],
      ['Ask the dean for form B now', 'Ask the dean ofr form B now'], ['Ask Robert for the form', 'Ask Robret for the form']], 'letters swapped, one left out, put in or changed');
    all('WW-other', false, [['Sent it to Bob', 'Sent it to Ann'], ['Form B is in', 'Form A is in'], ['The award is incomplete now', 'The award is complete now'], ['Due on 5/12 at noon', 'Due on 5/1 at noon'], ['Paid 600 to Ann', 'Paid 500 to Ann'],
      ['Ann told Bob', 'Bob told Ann'], ['It dropped by 5 percent', 'It dropped by -5 percent'], ['Cost was 1,250 then', 'Cost was 1,25 then'], ['Ask Marin for the form', 'Ask Marie for the form'], ['Call Bot today', 'Call Bob today'], ['See the form on file', 'See the from on file, Ann'], ['', 'Call Ann'],
      ['Paid 12600 to Ann', 'Paid 12500 to Ann'], ['Room 521 at noon', 'Room 512 at noon'], ['The form is gone', 'The form is done'], ['Call Bret now', 'Call Bert now'], ['He said no to it', 'He said on to it']],
      'a name, a letter, the order, a day, an amount, a sign, a short word');
    all('WW-few', false, [['Please call Ann', 'Call Ann'], ['Call my friend Ann', 'Call Ann'], ['Not in the budget', 'No'], ['Did Ann really call Bob about it on time', 'Ann call Bob about it'], ['Call Ann or Bob or Lee about it', 'Call Ann about it'],
      ['We need to ask the office if the form came back from Ann or Bob by Friday', 'We need the form from Ann by Friday'], ['The PI has not yet been told by anyone in the office that it is approved', 'The PI has it approved'], ['Is it a go? I think the dean will say in a week what is in the budget and when', 'Is the dean in the budget when it is']], 'the next note with the words of the first in it');
    all('WW-between', true, [['Call Ann soon, or Bob, about it', 'Call Ann or Bob about it'], ['Paid in full by the sponsor on Monday, as agreed', 'Paid by the sponsor on Monday'],
      ['We met Ann and Bob today and went through each line of the budget with both of them until it was late, then sent the form', 'We met Ann and Bob today and went through the budget with them, then sent the form']], 'a few words put between those of a longer note');
    all('WW-marks', false, [['Received attachment b', 'Received attachment a'], ['5 percent off', '.5 percent off'], ['500 due', '(500) due'], ['500 to Bob', '<500 to Bob'], ['Take a seat', 'Take seat a']], 'a letter by itself, a part of a number, a loss in brackets, less than');
    // the same with "some": whether any of it is left, for private words that were cut short or typed into
    var H = window.Penumbra.noteTextHolds, P = 'Ann is leaving in May, tell nobody', L = 'The budget of the lab is in the red', C = '\u6211\u4eec\u8981\u88c1\u5458', some = function (l, same) { return l.filter(function (x) { return f(x[0], x[1], true) !== same; }).map(function (x) { return JSON.stringify(x); }); };
    bad = some([['Ann is leaving', P], ['Ann', P], ['Ann is gone soon', P], ['ANN IS LEAVING', P], ['nobody', P], ['Please note: Ann is leaving', P], ['of the', L], ['lab is closed', L], ['Pay 500', 'Pay 500 to Bob'], ['My secret', 'My secrt'], [C.slice(0, 3), C], [C.slice(0, 3) + '\u5f00\u4f1a', C]], true);
    rec('WW-some', !bad.length, bad.join(' ; ') || 'cut short, a word of it, typed into, other capitals, a slip put right');
    bad = some([['The budget is fine', P], ['Thanks Ann', P], ['Ask Bob about travel', P], ['', P], ['!!!', P], ['Look in the folder', L], ['red ink', L], ['It is fine', 'Send it, it is due in May'], ['Pay 600 to Ann', 'Pay 500 to Bob'], ['\u5f00\u4f1a', C], ['constructor', P], ['__proto__', P]], false);
    rec('WW-none', !bad.length, bad.join(' ; ') || 'other words, small ones side by side as in it');
    bad = [["We can't pay", 'We can'], ['500,000 to Ann', '500'], ['FY26-27 budget', 'FY26'], ["Ann's leave", 'Ann'], ['5/12 at noon', '5/1'], ['Yesterday', 'Yes']].filter(function (x) { return H(x[0], x[1]); })
      .concat([['Yes, and more', 'Yes'], ['We can. Now', 'We can'], ['See: Ann', 'Ann'], ['Paid 500, then', 'Paid 500']].filter(function (x) { return !H(x[0], x[1]); })).map(function (x) { return JSON.stringify(x); });
    rec('WW-holds', !bad.length, bad.join(' ; ') || 'a text ends where its last word does');
  };
  // (2026-12-24) A note that was not saved, and what became of its box meanwhile: emptied, answered elsewhere, its file taken out or its card closed. Each message says what is still there
  function lastSaid() { return toast().split('\u00d7').filter(function (x) { return x.trim(); }).pop() || ''; }   // the newest toast: the older ones stand above it
  S.sentback = async function () {
    hold(true);
    var c = await openCard(K3, true), n, s, l, t, b, u, GONE = { code: 'parent_gone', message: 'gone' }, OPEN = { code: 'privacy_changed', 'private': 0, message: 'x' }, A = 'Its file "a.pdf" was taken out: attach it again.', cp;
    var stopUp = async function () { var x = function () { var e = document.querySelector('.pnb-upbar-cancel'); return e && !e.hidden ? e : null; }; await until(x, 4000); clickEl(x()); await sleep(300); };
    var noReply = async function () { var x = c.querySelector('.journal-rownote-reply-cancel'); put(c, ''); if (bnr(c)) clickEl(x); await sleep(60); };
    var again = async function () { await noReply(); await wipe(c); localStorage.removeItem(KEYP); c = await openCard(K3, true); };
    // a box emptied while its note was on its way: the note comes back when it fails; when it is saved nothing was typed since
    put(c, 'First words'); n = await send(c); put(c, ''); await no(n, 500, BUSY);
    rec('SB-emptied', tx(c) === 'First words' && stat(c) === 'busy What was not saved is back in this box.', said(c));
    n = await send(c); put(c, ''); await ok(n);
    rec('SB-emptied-saved', !tx(c) && !/typed since/.test(stat(c)), 'saved: ' + said(c));
    // private words, a reply everyone reads: the line under the box says so again when that post fails, the box emptied for a moment, or Reply pressed on a third note
    await tick(c, true); put(c, 'My secret'); await replyIt('901'); s = ln(c); n = await send(c); put(c, ''); await sleep(1300); t = ln(c); put(c, 'My secret'); await no(n, 500, BUSY); l = ln(c);
    rec('SB-mark', s === WASPRIV && t === '' && l === WASPRIV && tx(c) === 'My secret' && /^Replying to/.test(bnr(c)), JSON.stringify([s, t, l]) + ', ' + said(c));
    n = await send(c); await replyIt('905'); s = ln(c); await no(n, 500, BUSY);
    rec('SB-third', held[n].body.parent_id === '901' && s === '' && ln(c) === WASPRIV && /^Replying to Lee/.test(bnr(c)), 'on its way ' + JSON.stringify(s) + ', not saved: ' + said(c));
    await again();
    // the card closed behind a private note on its way, Reply pressed since: what was typed after that is for the thread it answers
    await tick(c, true); put(c, 'My secret'); n = await send(c); await replyIt('901'); put(c, 'Quite another thing'); await shut(); c = await openCard(K3, true); l = ln(c); s = tx(c); await ok(n);
    rec('SB-behind', l === '' && s === 'Quite another thing' && /^Replying to Pat/.test(bnr(c)) && ln(c) === '', JSON.stringify([s, l]) + ', saved: ' + said(c));
    await again();
    // the thread that was made public is not the one the box answers by now
    await replyIt('902'); put(c, 'Between us'); n = await send(c); await replyIt('901'); await no(n, 409, OPEN); s = stat(c);
    rec('SB-flip', /^The thread you were replying to was made visible to everyone since you started your reply, so nothing was posted\.$/.test(s), said(c));
    await again();
    // a note that was nothing but its file: the message speaks of a file
    await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); await no(n, 404, GONE);
    rec('SB-only', !bnr(c) && fname(c) === 'a.pdf' && /nothing was posted\. Your file is still here: Post adds it as a new note\./.test(stat(c)), said(c));
    unpick(c); await again();
    // the file taken out, then the card closed: the words come back alone, and the toast names the file. The same one picked again is that file
    put(c, 'With a file'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await shut(); await no(n, 500, BUSY); t = lastSaid(); c = await openCard(K3, true);
    rec('SB-out', tx(c) === 'With a file' && !fname(c) && t.indexOf(A) > 0 && /Your note is kept as a draft/.test(t), JSON.stringify(t.slice(-260)) + ', opened again: ' + said(c));
    pick(c, 'a.pdf'); n = await send(c); unpick(c); await shut(); c = await openCard(K3, true); await no(n, 500, BUSY);
    rec('SB-out-open', tx(c) === 'With a file' && !fname(c) && stat(c) === 'What was not saved is back in this box. ' + A, 'opened before the answer: ' + said(c));
    pick(c, 'a.pdf'); n = await send(c); unpick(c); pick(c, 'a.pdf'); put(c, 'Other words'); await shut(); await no(n, 500, BUSY); t = lastSaid(); c = await openCard(K3, true);
    rec('SB-same', /With a file/.test(tx(c)) && /Other words/.test(tx(c)) && fname(c) === 'a.pdf' && !/could not be kept|taken out/.test(t), JSON.stringify(t.slice(-260)) + ', opened again: ' + said(c));
    unpick(c); await again();
    // an upload stopped by its Cancel, the words replaced or its file taken out by then
    put(c, 'First words'); pick(c, 'a.pdf'); n = await send(c); put(c, 'Quite another thing'); await stopUp();
    rec('SB-stop', tx(c).replace(/\s+/g, ' ') === 'First words Quite another thing' && fname(c) === 'a.pdf' && stat(c) === 'Sending the file was cancelled: nothing was posted. What was not saved is back in this box.', said(c));
    put(c, ''); n = await send(c); unpick(c); await stopUp();
    rec('SB-stop-only', !tx(c) && !fname(c) && stat(c) === 'Sending the file was cancelled: nothing was posted. ' + A, 'nothing but a file, taken out: ' + said(c));
    await again(); await shut();
    // the card closed, and what was typed since goes on from what was sent: one text. "Not yet" does not go on from "No"
    c = await openCard(K3, true); put(c, 'Call Ann'); n = await send(c); put(c, 'Call Ann today'); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true); s = tx(c); put(c, '');
    await sleep(60); put(c, 'No'); n = await send(c); put(c, 'Not yet'); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true);
    rec('SB-begins', s === 'Call Ann today' && /^No\s+Not yet$/.test(tx(c)), JSON.stringify(s) + ', then ' + said(c));
    await wipe(c); localStorage.removeItem(KEYP);
  };
  // ...and the same in the Journal panel
  S.sentpanel = async function () {
    hold(true); await openPanel();
    var n, s, l, t, GONE = { code: 'parent_gone', message: 'gone' }, OPEN = { code: 'privacy_changed', 'private': 0, message: 'x' }, A = 'Its file "a.pdf" was taken out: attach it again.', cp = document.getElementById('journalComposer');
    var stopUp = async function () { var x = function () { var e = document.querySelector('.pnb-upbar-cancel'); return e && !e.hidden ? e : null; }; await until(x, 4000); clickEl(x()); await sleep(300); };
    var clear = async function () { unpick(cp); pput(''); var x = document.querySelector('.journal-reply-cancel'); if (x && pban()) clickEl(x); await sleep(60); await ptick(false); localStorage.removeItem(KEYP); };
    pput('First words'); n = await psend(); pput(''); await no(n, 500, BUSY); l = pnl();
    rec('SP-emptied', l.text === 'First words' && /busy What you sent is back in the box\.$/.test(l.status), ps());
    n = await psend(); pput(''); await ok(n); l = pnl();
    rec('SP-emptied-saved', !l.text && /^Note saved\.$/.test(l.status), 'saved: ' + ps());
    await clear(); await ptick(true); pput('My secret'); await preply('901'); s = pnl().line; n = await psend(); pput(''); await sleep(500); t = pnl().line; pput('My secret'); await no(n, 500, BUSY); l = pnl();
    rec('SP-mark', s === WASPRIV && t === '' && l.line === WASPRIV && l.text === 'My secret' && !!pban(), JSON.stringify([s, t, l.line]) + ', ' + ps());
    n = await psend(); await preply('905'); s = pnl().line; await no(n, 500, BUSY);
    rec('SP-third', String(held[n].body.parent_id) === '901' && s === '' && pnl().line === WASPRIV && !!pban(), 'on its way ' + JSON.stringify(s) + ', not saved: ' + ps());
    n = await psend(); await preply('901'); pput('Quite another thing'); s = pnl().line; await no(n, 500, BUSY); l = pnl();
    rec('SP-third-words', l.text.replace(/\s+/g, ' ') === 'My secret Quite another thing' && l.line === WASPRIV, 'its words replaced as well: ' + JSON.stringify(s) + ', ' + ps());
    await clear(); await preply('902'); pput('Between us'); n = await psend(); await preply('901'); await no(n, 409, OPEN); l = pnl();
    rec('SP-flip', /The thread you were replying to was made visible to everyone who can open the report since you started your reply, so your reply was not posted\. Your text is still in the box: check who will see it, then post again\.$/.test(l.status), ps());
    await clear(); await preply('901'); pfile('a.pdf'); n = await psend(); await no(n, 404, GONE); l = pnl();
    rec('SP-only', l.file === 'a.pdf' && !pban() && /your reply was not posted\. Your file is still in the box: Post Note adds it as a new note\.$/.test(l.status), ps());
    await clear(); await preply('901'); pfile('a.pdf'); n = await psend(); unpick(cp); await no(n, 404, GONE); l = pnl();
    rec('SP-only-out', !l.file && /your reply was not posted\. Its file "a\.pdf" was taken out: attach it again\.$/.test(l.status), ps());
    await clear(); pput('First words'); pfile('a.pdf'); n = await psend(); pput('Quite another thing'); await stopUp(); l = pnl();
    rec('SP-stop', l.text.replace(/\s+/g, ' ') === 'First words Quite another thing' && l.file === 'a.pdf' && l.status === 'Sending the file was cancelled: nothing was posted. What you sent is back in the box, above what you typed since.', ps());
    // the panel closed when the answer comes: the toast says what is in the box, and where
    await clear(); await sleep(700); pput('First words'); n = await psend(); pput('Other words'); await shutPanel(); await no(n, 500, BUSY); t = lastSaid();
    rec('SP-toast', /busy What you sent is back in the journal box, above what you typed since\. Open the journal to post it again\.$/.test(t), JSON.stringify(t.slice(-260)));
    await openPanel(); l = pnl();
    rec('SP-toast-box', /^First words\s+Other words$/.test(l.text), ps());
    await clear(); await sleep(700); await preply('901'); pfile('a.pdf'); n = await psend(); unpick(cp); await shutPanel(); await no(n, 404, GONE); t = lastSaid();
    rec('SP-toast-out', t.indexOf(A) > 0 && !/still in the journal box/.test(t), JSON.stringify(t.slice(-260)));
    await openPanel(); await clear();
  };
  // (2026-12-24, the third reader of these rules) What comes back of a note that was not saved, and as what: private words stay private when a Reply picked since is cancelled;
  // a file taken out by hand stays out and is named; a reply cancelled before its card closed comes back as it was left; the line speaks of private words where some are
  S.backcard = async function () {
    hold(true);
    var OPEN = { code: 'privacy_changed', 'private': 0, message: 'x' }, SHUTIN = { code: 'privacy_changed', 'private': 1, message: 'x' }, GONE = { code: 'parent_gone', message: 'gone' }, A = 'Its file "a.pdf" was taken out: attach it again.', ONLY = 'Only you will see this.',
        BACK = 'What was not saved is back in this box.', N0 = JSON.stringify(window.__J.notes[K3]), c = await openCard(K3, true), n, s, t, l, w, bad;
    var cancel = async function () { var x = c.querySelector('.journal-rownote-reply-cancel'); if (x && bnr(c)) clickEl(x); await sleep(60); };
    var again = async function () { if (!card()) c = await openCard(K3, true); unpick(c); put(c, ''); await cancel(); await wipe(c); localStorage.removeItem(KEYP); c = await openCard(K3, true); };
    var reopen = async function () { await shut(); c = await openCard(K3, true); };
    var asNew = async function () { var k = await send(c), q = held[k].body; await no(k, 500, BUSY); return !q.parent_id && +q['private'] === 1; };   // it goes out as a private new note
    var one = function () { return tx(c).replace(/\s+/g, ' '); };
    bad = [];
    for (w of [['a reply in a private thread', 500, BUSY], ['...its thread public by now', 409, OPEN], ['...its thread deleted', 404, GONE], ['a private new note', 500, BUSY], ['private words under a thread everyone reads', 500, BUSY], ['private words under such a thread, others typed for the next', 500, BUSY], ['a file alone', 500, BUSY]]) {
      l = / others typed /.test(w[0]); if (l || /^(a reply|\.\.\.|a file)/.test(w[0])) await replyIt('902'); else await tick(c, true);   // (its Private box was never ticked: Reply goes from a private thread straight to an open one)
      if (w[0] === 'a file alone') pick(c, 'a.pdf'); else put(c, 'Between us');
      if (/^private words/.test(w[0])) await replyIt('901');
      n = await send(c); if (l) put(c, ''); await replyIt(/^private words/.test(w[0]) ? '905' : '901'); if (l) put(c, 'For Lee'); await cancel(); s = [pb(c).checked, ln(c)]; await no(n, w[1], w[2]);
      l = !bnr(c) && s[0] && s[1] === ONLY && pb(c).checked && ln(c) === ONLY; s = JSON.stringify(s) + ', ' + said(c);
      if (!l || !(await asNew())) bad.push(w[0] + ': ' + s);
      await again();
    }
    rec('BC-cross', !bad.length, bad.join(' | ') || 'on their way, Reply on a note everyone reads pressed and cancelled: a private new note');
    // ...and when the note answered since is deleted
    await tick(c, true); put(c, 'Between us'); n = await send(c); await replyIt('901'); await noThread(['901']); s = stat(c); l = !bnr(c) && pb(c).checked && ln(c) === ONLY; await no(n, 500, BUSY);
    rec('BC-gone', l && / Private is ticked, as your text was:/.test(s) && !bnr(c) && pb(c).checked && (await asNew()), JSON.stringify(s) + ', not saved: ' + said(c));
    window.__J.notes[K3] = JSON.parse(N0); window.Penumbra.journalRowNotesChanged(); await sleep(300); await again();
    // a note that was nothing but its file, and that taken out by hand
    pick(c, 'a.pdf'); n = await send(c); unpick(c); put(c, 'Next: call Ann'); await no(n, 500, BUSY);
    rec('BC-out', one() === 'Next: call Ann' && !fname(c) && stat(c) === 'busy ' + A, said(c));
    await again(); await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await replyIt('905'); await no(n, 500, BUSY);
    rec('BC-out-reply', /^Replying to Lee/.test(bnr(c)) && !fname(c) && stat(c) === 'busy ' + A, 'Reply pressed on another note since: ' + said(c));
    await again(); await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await no(n, 404, GONE);
    rec('BC-out-gone', !bnr(c) && !fname(c) && stat(c) === 'The note you were replying to was deleted, so nothing was posted. ' + A, said(c));
    await again(); await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await shut(); await no(n, 409, SHUTIN); t = lastSaid(); c = await openCard(K3, true);
    rec('BC-out-shut', !tx(c) && !fname(c) && t.trim() === 'NOT SAVED: The thread you were replying to was made private since you started your reply, so nothing was posted. ' + A, JSON.stringify(t) + ', opened again: ' + said(c));
    await again(); await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); unpick(c); put(c, 'Yes, Pat'); await shut(); await no(n, 500, BUSY); t = lastSaid(); c = await openCard(K3, true);
    rec('BC-out-words', one() === 'Yes, Pat' && !fname(c) && /^Replying to Pat/.test(bnr(c)) && t.indexOf(A) > 0, 'an answer typed since: ' + JSON.stringify(t) + ', opened again: ' + said(c));
    await again(); put(c, 'With a file'); pick(c, 'a.pdf'); n = await send(c); unpick(c); await reopen(); pick(c, 'a.pdf'); await no(n, 500, BUSY); t = lastSaid();
    rec('BC-out-again', one() === 'With a file' && fname(c) === 'a.pdf' && !/taken out|could not be kept/.test(t + stat(c)), 'attached again in the card opened since: ' + JSON.stringify(t) + ', ' + said(c));
    await again();
    // another file of the same name is another file
    put(c, 'Form, Smith'); pick(c, 'a.pdf'); n = await send(c); put(c, 'Form, Jones'); pick(c, 'a.pdf', 1); await no(n, 500, BUSY); s = said(c);
    l = one() === 'Form, Smith Form, Jones' && fname(c) === 'a.pdf' && /The file "a\.pdf" could not be kept beside the one picked since/.test(stat(c)); await again();
    put(c, 'Form, Smith'); pick(c, 'a.pdf'); n = await send(c); put(c, 'Form, Jones'); unpick(c); pick(c, 'a.pdf'); await no(n, 500, BUSY); l = l && stat(c) === 'busy ' + BACK; s += '; the same one again: ' + said(c); await again();
    put(c, 'Form, Smith'); pick(c, 'a.pdf'); n = await send(c); pick(c, 'a.pdf', 1); await no(n, 500, BUSY);
    rec('BC-name', l && stat(c) === 'busy' && fname(c) === 'a.pdf', s + '; a newer copy of it, the words as they were: ' + said(c));
    await again();
    // its reply cancelled, then the card closed: back as it was left
    await replyIt('901'); put(c, 'For Pat'); n = await send(c); await cancel(); await tick(c, true); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true); s = said(c);
    rec('BC-left', one() === 'For Pat' && !bnr(c) && pb(c).checked && ln(c) === ONLY && (await asNew()), 'Private ticked: ' + s);
    await again(); await replyIt('901'); pick(c, 'a.pdf'); n = await send(c); await cancel(); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true);
    rec('BC-left-file', fname(c) === 'a.pdf' && !bnr(c), 'a file alone: ' + said(c));
    await again();
    // the thread was opened to everyone, and the box holds other words: a private new note, so no word of who would see the reply
    await replyIt('902'); put(c, 'Between us'); n = await send(c); put(c, 'Ask Bob about travel'); await no(n, 409, OPEN); w = 'The thread you were replying to was made visible to everyone since you started your reply, so nothing was posted. ';
    l = stat(c) === w + BACK + ' The text is not a reply any more: Post adds it as a new note, with Private ticked.'; s = said(c); await again();
    await replyIt('902'); put(c, 'Between us'); n = await send(c); put(c, 'Ask Bob about travel'); await shut(); await no(n, 409, OPEN); t = lastSaid(); c = await openCard(K3, true);
    rec('BC-next', l && one() === 'Between us Ask Bob about travel' && pb(c).checked && t.indexOf('NOT SAVED: ' + w) === 0 && !/check before you post/.test(t), s + '; the card closed: ' + JSON.stringify(t) + ', ' + said(c));
    await again();
    // Reply on a note everyone reads while a private one is on its way: the line is for its words, whole or cut short, not for what is typed for that thread
    bad = [];
    for (w of [['The budget is fine', ''], ['Ann is leaving', WASPRIV], ['Ann is leaving in May, tell nobody', WASPRIV, ' yet']]) {
      for (t of ['open', 'closed']) {
        await tick(c, true); put(c, 'Ann is leaving in May, tell nobody'); n = await send(c); await replyIt('901'); if (!w[2]) put(c, ''); put(c, w[0] + (w[2] || '')); if (t === 'closed') await reopen();
        await ok(n); await sleep(500); if (ln(c) !== w[1] || one() !== w[0] + (w[2] || '')) bad.push(t + ': ' + said(c)); window.__J.notes[K3] = JSON.parse(N0); await again();
      }
    }
    rec('BC-line', !bad.length, bad.join(' | ') || 'saved, the card open and closed: other words, some of them, all with one more');
    // ...a private file under such a thread, taken out by hand
    await tick(c, true); pick(c, 'a.pdf'); await replyIt('901'); await sleep(500); s = ln(c); unpick(c); await sleep(600); t = ln(c); put(c, 'Yes, Pat'); await sleep(600);
    bad = s === WASPRIV && t === '' && ln(c) === '' ? [] : ['not sent yet: ' + JSON.stringify([s, t, ln(c)])]; await again();
    await tick(c, true); pick(c, 'a.pdf'); await replyIt('901'); n = await send(c); unpick(c); await sleep(500); await no(n, 500, BUSY); put(c, 'Yes, Pat'); await sleep(600); if (ln(c) !== '' || !bnr(c)) bad.push('a reply on its way: ' + said(c)); await again();
    await tick(c, true); pick(c, 'a.pdf'); n = await send(c); unpick(c); await replyIt('901'); put(c, 'Yes, Pat'); await no(n, 500, BUSY); await sleep(600); if (ln(c) !== '' || !bnr(c)) bad.push('a new note on its way, Reply pressed since: ' + said(c)); await again();
    rec('BC-line-file', !bad.length, bad.join(' | ') || 'taken out by hand: nothing private is left');
    // the card closed: "We can" is not the beginning of "We can't"
    bad = [];
    for (w of [['We can', "We can't pay"], ['Paid 500', 'Paid 500,000 to Ann'], ['Budget FY26', 'Budget FY26-27']]) {
      put(c, w[0]); n = await send(c); put(c, w[1]); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true); if (one() !== w.join(' ')) bad.push(said(c)); await again();
    }
    rec('BC-goes', !bad.length, bad.join(' | ') || 'both texts are there');
    pick(c, 'a.pdf'); n = await send(c); var x = function () { var e = document.querySelector('.pnb-upbar-cancel'); return e && !e.hidden ? e : null; }; await until(x, 4000); clickEl(x()); await sleep(300);
    rec('BC-stop', fname(c) === 'a.pdf' && stat(c) === 'Sending the file was cancelled: nothing was posted. Your file is still here.', said(c));
    unpick(c); await wipe(c); localStorage.removeItem(KEYP);
  };
  // ...and the same in the Journal panel
  S.backpanel = async function () {
    hold(true); await openPanel();
    var OPEN = { code: 'privacy_changed', 'private': 0, message: 'x' }, GONE = { code: 'parent_gone', message: 'gone' }, A = 'Its file "a.pdf" was taken out: attach it again.', ONLY = 'Only you will see this.', NOREPLY = 'The text is not a reply any more: Post Note adds it as a new note',
        N0 = JSON.stringify(window.__J.notes[K3]), cp = document.getElementById('journalComposer'), n, s, t, l, w, b, bad;
    var cancel = async function () { var x = document.querySelector('.journal-reply-cancel'); if (x && pban()) clickEl(x); await sleep(60); };
    var again = async function () { unpick(cp); pput(''); await cancel(); await ptick(false); localStorage.removeItem(KEYP); };
    var asNew = async function () { var k = await psend(), q = held[k].body; await no(k, 500, BUSY); return !q.parent_id && +q['private'] === 1; };
    var one = function () { return pnl().text.replace(/\s+/g, ' '); };
    bad = [];
    for (w of [['a reply in a private thread', 500, BUSY], ['...its thread public by now', 409, OPEN], ['...its thread deleted', 404, GONE], ['a private new note', 500, BUSY], ['private words under a thread everyone reads', 500, BUSY], ['a file alone', 500, BUSY]]) {
      if (/^(a reply|\.\.\.|a file)/.test(w[0])) await preply('902'); else await ptick(true);
      if (w[0] === 'a file alone') pfile('a.pdf'); else pput('Between us');
      if (/^private words/.test(w[0])) await preply('901');
      n = await psend(); await preply(/^private words/.test(w[0]) ? '905' : '901'); await cancel(); l = pnl(); s = l.on && l.line === ONLY && /^Reply cancelled\. Your text was going to be private, so Private is ticked for it/.test(l.status); t = ps(); await no(n, w[1], w[2]); l = pnl();
      s = s && !pban() && l.on && l.line === ONLY; t += ', then ' + ps(); if (!s || !(await asNew())) bad.push(w[0] + ': ' + t);
      await again();
    }
    rec('BP-cross', !bad.length, bad.join(' | ') || 'on their way, Reply on a note everyone reads pressed and cancelled: a private new note');
    await ptick(true); pput('Between us'); n = await psend(); await preply('901'); window.__J.notes[K3] = window.__J.notes[K3].filter(function (q) { return q.ID !== '901' && q.PARENT_ID !== '901'; }); window.PenumbraJournal.reload(); await sleep(400); l = pnl(); s = ps(); await no(n, 500, BUSY);
    rec('BP-gone', l.on && l.line === ONLY && /It was going to be private, so Private is ticked for your text/.test(l.status) && !pban() && pnl().on && (await asNew()), 'the note answered since is deleted: ' + s);
    window.__J.notes[K3] = JSON.parse(N0); window.PenumbraJournal.reload(); await sleep(400); await again();
    // under the note it answered, not under one picked since with nothing for it in the box
    await preply('901'); pput('Yes, go ahead'); n = await psend(); pput(''); await preply('905'); await no(n, 500, BUSY); s = ps(); l = /^Replying to Pat/.test(pban()) && one() === 'Yes, go ahead'; t = await psend(); b = held[t].body; await no(t, 500, BUSY);
    rec('BP-own', l && b.parent_id === '901' && b.expect_private === 0, s + ', sent again ' + JSON.stringify(b));
    n = await psend(); pput(''); await shutPanel(); await openPanel(); s = ps(); await no(n, 500, BUSY);
    rec('BP-open', !/Replying/.test(s) && /^Replying to Pat/.test(pban()) && one() === 'Yes, go ahead' && /busy What you sent is back in the box\.$/.test(pnl().status), 'closed and opened: ' + s + ', not saved: ' + ps());
    await again(); await preply('902'); pput('Between us'); n = await psend(); pput(''); await preply('902'); pput('and the form'); await no(n, 500, BUSY); l = pnl(); s = ps(); t = await psend(); b = held[t].body; await no(t, 500, BUSY);
    rec('BP-again', one() === 'Between us and the form' && /^Replying to/.test(pban()) && /^Replying in a private thread/.test(l.line) && b.parent_id === '902' && b.expect_private === 1, 'Reply on the same note once more: ' + s + ', sent again ' + JSON.stringify(b));
    await again(); pput('Budget approved'); n = await psend(); pput(''); await preply('902'); await no(n, 500, BUSY); l = pnl();
    rec('BP-new', !pban() && !l.on && l.text === 'Budget approved' && l.status.indexOf(NOREPLY + '.') > 0, 'a new note, Reply pressed since: ' + ps());
    await again(); await preply('901'); pput('Yes, go ahead'); n = await psend(); pput(''); await cancel(); pput('Budget is due'); await no(n, 500, BUSY); s = ps(); l = /^Replying to Pat/.test(pban()) && one() === 'Yes, go ahead Budget is due'; await again();
    await preply('901'); pput('Yes, go ahead'); n = await psend(); pput(''); await cancel(); await ptick(true); pput('For me'); await no(n, 500, BUSY); w = pnl();
    rec('BP-next', l && !pban() && w.on && w.line === ONLY && one() === 'Yes, go ahead For me' && w.status.indexOf(NOREPLY + ', with Private ticked.') > 0, 'a new note typed since: ' + s + '; a private one: ' + ps());
    await again(); await ptick(true); pput('For me'); n = await psend(); pput(''); await preply('902'); pput('For Lee'); await no(n, 500, BUSY); l = pnl();
    rec('BP-two', !pban() && l.on && one() === 'For me For Lee' && l.status.indexOf(NOREPLY + ', with Private ticked.') > 0, 'private words, and others for a private thread: ' + ps());
    await again(); await preply('901'); pput('Yes, go ahead'); n = await psend(); pput(''); window.Penumbra.journalReportId = '77'; await no(n, 500, BUSY); l = !pban() && one() === 'Yes, go ahead'; s = ps(); window.Penumbra.journalReportId = null;
    rec('BP-copy', l, 'the page shows a copy of the report by now, which has no such note: ' + s);
    await again();
    // a file picked while a file was on its way is no part of it: private, it is said under a thread everyone reads
    pfile('a.pdf'); n = await psend(); pfile('b.pdf'); await ptick(true); await preply('901'); s = pnl().line; await no(n, 500, BUSY); l = pnl();
    rec('BP-file', s === WASPRIV && l.line === WASPRIV && l.file === 'b.pdf', JSON.stringify(s) + ', not saved: ' + ps());
    await again(); await ptick(true); pfile('a.pdf'); await preply('901'); s = pnl().line; n = await psend(); unpick(cp); await sleep(60); t = pnl().line; await no(n, 500, BUSY); pput('Yes, Pat'); await sleep(400); l = pnl();
    bad = s === WASPRIV && t === '' && l.line === '' && l.status.slice(-A.length) === A ? [] : ['a reply on its way: ' + JSON.stringify([s, t]) + ', ' + ps()];
    await again(); await ptick(true); pfile('a.pdf'); n = await psend(); unpick(cp); await preply('901'); pput('Yes, Pat'); await no(n, 500, BUSY); await sleep(400); if (pnl().line !== '' || !pban()) bad.push('a new note on its way, Reply pressed since: ' + ps());
    rec('BP-line-file', !bad.length, bad.join(' | ') || 'taken out by hand: nothing private is left');
    await again(); bad = [];
    for (w of [['The budget is fine', ''], ['Ann is leaving', WASPRIV], ['Ann is leaving in May, tell nobody yet', WASPRIV]]) {
      await ptick(true); pput('Ann is leaving in May, tell nobody'); n = await psend(); await preply('901'); if (!/yet$/.test(w[0])) pput(''); pput(w[0]); await ok(n); await sleep(300); if (pnl().line !== w[1] || one() !== w[0]) bad.push(ps()); await again();
    }
    rec('BP-line', !bad.length, bad.join(' | ') || 'saved: other words, some of them, all with one more');
    pput('Form, Smith'); pfile('a.pdf'); n = await psend(); pput('Form, Jones'); pfile('a.pdf', 1); await no(n, 500, BUSY); l = pnl(); s = ps(); w = one() === 'Form, Smith Form, Jones' && l.file === 'a.pdf' && /The file "a\.pdf" could not be kept beside the one picked since/.test(l.status);
    await again(); pput('Form, Smith'); pfile('a.pdf'); n = await psend(); pput('Form, Jones'); unpick(cp); pfile('a.pdf'); await no(n, 500, BUSY); w = w && /above what you typed since\.$/.test(pnl().status); s += '; the same one again: ' + ps();
    await again(); pput('Form, Smith'); pfile('a.pdf'); n = await psend(); pfile('a.pdf', 1); await no(n, 500, BUSY);
    rec('BP-name', w && /busy$/.test(pnl().status) && pnl().file === 'a.pdf', s + '; a newer copy of it, the words as they were: ' + ps());
    await again(); await preply('902'); pfile('a.pdf'); n = await psend(); unpick(cp); await no(n, 409, OPEN); l = pnl();
    rec('BP-flip', /^The thread you were replying to was made visible to everyone who can open the report since you started your reply, so your reply was not posted\. Its file "a\.pdf" was taken out: attach it again\.$/.test(l.status), ps());
    await again(); pfile('a.pdf'); n = await psend(); var x = function () { var e = document.querySelector('.pnb-upbar-cancel'); return e && !e.hidden ? e : null; }; await until(x, 4000); clickEl(x()); await sleep(300);
    rec('BP-stop', pnl().file === 'a.pdf' && pnl().status === 'Sending the file was cancelled: nothing was posted. Your file is still in the box.', ps());
    await sleep(700); n = await psend(); await shutPanel(); await no(n, 500, BUSY); t = lastSaid();
    rec('BP-toast', /busy Your file is still in the journal box: open the journal to post it again\.$/.test(t.trim()), JSON.stringify(t));
    await openPanel(); await again();
  };
  // text typed into an edit after Save, and Reply: it comes back when its save is in (before, it was sent over the note's old text), with that as its start
  S.backlater = async function () {
    hold(true); await openPanel(); var n, s, l, b;
    await pedit('802'); pput('Budget two'); n = await psend(); pput('Budget two and more'); await preply('901'); clickEl(document.querySelector('.journal-reply-cancel')); await sleep(80); l = pnl(); s = ps();
    rec('BL-wait', !l.text && !pban() && /kept: Edit on that note brings it back\.$/.test(l.status), s);
    await ok(n); await sleep(300);
    rec('BL-back', pEdit('Budget two and more') && /^Note updated\. Your edit that was not saved is back in the box: Save it, or cancel the edit\.$/.test(pnl().status), ps());
    n = await psend(); b = held[n].body;
    rec('BL-base', b.action === 'edit' && b.base_text === 'Budget two' && b.note_text === 'Budget two and more', JSON.stringify(b));
    await ok(n); await sleep(200);
    await pedit('802'); pput('Budget three'); n = await psend(); pput('Budget three and more'); await preply('901'); await shutPanel(); await openPanel(); l = pnl(); s = ps(); await ok(n); await sleep(300);
    rec('BL-open', !l.text && pEdit('Budget three and more'), 'the panel closed and opened before the answer: ' + s + ', then ' + ps());
    n = await psend(); b = held[n].body;
    rec('BL-open-base', b.action === 'edit' && b.base_text === 'Budget three' && b.note_text === 'Budget three and more', JSON.stringify(b));
  };
  // a typo put right while the edit saves, the card closed, the save fails: one text comes back, the newest. And a Private box ticked while a post is on its way stays
  S.savetypo = async function () {
    hold(true);
    var c = await openCard(K3, true), n, s;
    await editIt('905'); put(c, 'The budgt is due'); n = await send(c); put(c, 'The budget is due'); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true);
    rec('SY-one', isEdit(c, 'The budget is due'), said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    await editIt('905'); put(c, 'First words'); n = await send(c); await shut(); c = await openCard(K3, true); await editIt('905'); await no(n, 500, BUSY); s = said(c);
    rec('SY-idle', isEdit(c, 'First words') && /Save to try again\./.test(s), 'edited again, nothing typed yet, when the first save failed: ' + s);
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    await editIt('905'); put(c, 'Second words'); n = await send(c); put(c, 'Second words, and more'); await shut(); c = await openCard(K3, true); var on = isEdit(c, 'Second words, and more'); await no(n, 500, BUSY); s = said(c); clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await editIt('905');
    rec('SY-later', on && /Your edit is open again in the row's card: Save to try again\./.test(s) && !/Second words/.test(tx(c)), 'typed on, the card closed and opened on it, and the save fails: ' + s + ', cancelled and edited again: ' + said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await tick(c, false);
    put(c, 'For everyone'); n = await send(c); await tick(c, true); put(c, 'For everyone, and one for me'); await ok(n);
    rec('SY-tick', held[n].body['private'] === undefined && pb(c).checked && ln(c) === 'Only you will see this.', 'sent private ' + held[n].body['private'] + ', then ' + said(c));
    await wipe(c); localStorage.removeItem(KEYP);
    // ...the one Cancel ticks: a reply in a private thread begun and dropped while the post is on its way
    c = await openCard(K3, true); await tick(c, false); put(c, 'For all of you'); n = await send(c); await replyIt('902'); put(c, 'Between us'); clickEl(c.querySelector('.journal-rownote-reply-cancel')); await sleep(60); s = pb(c).checked; await ok(n);
    rec('SY-tick-cancel', s && tx(c) === 'Between us' && pb(c).checked && ln(c) === 'Only you will see this.', 'ticked ' + s + ', then ' + said(c));
  };
  // two texts of one note's edit that are saved nowhere: both come back
  S.twoedits = async function () {
    hold(true);
    var c = await openCard(K3, true), a, n, s;
    await editIt('905'); put(c, 'First words'); n = await send(c); await shut(); c = await openCard(K3, true); await editIt('905'); put(c, 'Second words'); await no(n, 500, BUSY); await shut(); c = await openCard(K3, true);
    rec('TE-open', isEdit(c, 'First words\nSecond words'), 'the save failed with the note edited again: ' + said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    await editIt('905'); put(c, 'Third words'); n = await send(c); await shut(); c = await openCard(K3, true); await editIt('905'); put(c, 'Fourth words'); await shut(); await no(n, 500, BUSY); c = await openCard(K3, true);
    rec('TE-shut', isEdit(c, 'Third words\nFourth words'), '...and that card closed as well: ' + said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); await shut();
    // two boxes open on one row
    a = drawInline(K3); await editIt('905', a); put(a, 'In the card'); c = await openCard(K3, true); await editIt('905'); put(c, 'In the note card'); await inlineCancel(a); await shut(); c = await openCard(K3, true);
    rec('TE-boxes', isEdit(c, 'In the card\nIn the note card'), said(c));
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60);
    // ...the one with more written after the other: once
    await inlineAdd(a); await editIt('905', a); put(a, 'Yes'); await editIt('905'); put(c, 'Yes, and more'); await inlineCancel(a); await shut(); c = await openCard(K3, true);
    rec('TE-more', isEdit(c, 'Yes, and more'), said(c));
    // Edit on that note, with both kept beside another's
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); put(c, ''); await shut();
    if (!a.querySelector('.journal-rownote-input')) await inlineAdd(a);
    await editIt('905', a); put(a, 'One'); await replyIt('901', a); c = await openCard(K3, true); if (!isEdit(c, 'One')) await editIt('905'); s = said(c);
    rec('TE-reply', isEdit(c, 'One'), s);
    // a card's box folds away while an edit is saved, and opens again on what is kept of another note's: that one stays
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(60); put(c, ''); await shut(); a.parentNode.remove();
    a = drawInline(K3); await editIt('902', a); put(a, 'Of the other note'); await editIt('905', a); put(a, 'Fifth words'); n = await send(a); hideDet(a);
    c = await openCard(K3, true); await shut(); a.parentNode.style.display = ''; await inlineAdd(a); s = said(a);
    await ok(n); rec('TE-folded', isEdit(a, 'Of the other note'), 'opened again: ' + s + '; the first one saved: ' + said(a));
    await inlineCancel(a);
  };
  // the reader makes a thread visible to everyone while a reply to it waits behind an edit: that reply is not refused for it
  S.flipaside = async function () {
    hold(true);
    var c = await openCard(K3, true), n, b, s;
    await replyIt('902'); put(c, 'For all of you'); await editIt('905'); clickEl(item('902').querySelector('.journal-rownote-priv-btn')); await sleep(500);
    clickEl(c.querySelector('.journal-rownote-edit-cancel')); await sleep(80); s = ln(c); n = await send(c); b = held[n].body;
    rec('FA-card', s === NOWALL && b.parent_id === '902' && b.expect_private === 0, JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
    await ok(n); await shut(); await flip(true);
    await openPanel(); await preply('902'); pput('For all of you, too'); await pedit('905'); clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="902"] .journal-note-priv-btn')); await sleep(500);
    clickEl(document.querySelector('.journal-edit-cancel')); await sleep(80); s = pnl().line; n = await psend(); b = held[n].body;
    rec('FA-panel', s === NOWALL && b.parent_id === '902' && b.expect_private === 0, JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
  };
  // nothing but a file picked for a private reply, and the edit begun over it is refused for good: the file is as private as a text
  S.filealone = async function () {
    hold(true);
    var DEAD = { message: 'Note not found.' }, WITH = /The file you had picked before the edit is with it\. It was private, so Private is ticked/, c = await openCard(K3, true), n, b, s, on;
    await replyIt('902'); pick(c, 'salary.pdf'); await sleep(60); await editIt('905'); put(c, 'Edit words'); n = await send(c); await no(n, 404, DEAD); s = said(c); on = pb(c).checked; n = await send(c); b = held[n].body;
    rec('FH-card', WITH.test(s) && on && b.action === 'add' && !b.parent_id && String(b['private']) === '1' && !!b.attachment && b.note_text === 'Edit words', s + ', sent private ' + b['private']);
    await ok(n); await shut();
    // ...a file for everyone: said, and nothing is ticked
    c = await openCard(K3, true); await tick(c, false); pick(c, 'plan.pdf'); await sleep(60); await editIt('905'); put(c, 'Edit words'); n = await send(c); await no(n, 404, DEAD); s = stat(c);
    rec('FH-open', /The file you had picked before the edit is with it\.$/.test(s) && !pb(c).checked && fname(c) === 'plan.pdf', said(c));
    unpick(c); await wipe(c);
    await openPanel(); await ptick(false); await preply('902'); pfile('salary.pdf'); await sleep(60); await pedit('905'); pput('Edit words'); n = await psend(); await no(n, 404, DEAD); s = ps(); on = pnl().on; n = await psend(); b = held[n].body;
    rec('FH-panel', WITH.test(s) && on && b.action === 'add' && !b.parent_id && String(b['private']) === '1' && !!b.attachment && b.note_text === 'Edit words', s + ', sent private ' + b['private']);
  };
  // what was typed on while an edit was on its way waits behind a Reply, which is cancelled: it goes on from the text that is stored now
  S.landfirst = async function () {
    hold(true); await openPanel(); var n, b, s, l;
    await pedit('905'); pput('One'); n = await psend(); pput('One and more'); await preply('901'); clickEl(document.querySelector('.journal-reply-cancel')); await sleep(60); await ok(n); await sleep(300); l = pnl(); s = ps(); n = await psend(); b = held[n].body;
    rec('LF-base', l.text === 'One and more' && b.action === 'edit' && b.note_id === '905' && b.base_text === 'One', s + ', sent base_text ' + JSON.stringify(b.base_text));
    rec('LF-said', /^Note updated\./.test(l.status) && /is back in the box/.test(l.status) && !/Edit on that note/.test(l.status), JSON.stringify(l.status));
    // ...the reply is still open: the words wait, and that is said
    await ok(n); await sleep(200); await pedit('905'); pput('Two'); n = await psend(); pput('Two and more'); await preply('901'); await ok(n); await sleep(300); s = pnl().status; await pedit('905'); l = pnl(); n = await psend();
    rec('LF-wait', /is kept: Edit on that note brings it back/.test(s) && l.text === 'Two and more' && held[n].body.base_text === 'Two', JSON.stringify(s) + ', then ' + ps());
    await ok(n);
  };
  // an edit of a private note that waits, and a letter typed before the list is read again: neither is refused for what its writer did themself
  S.flipkept = async function () {
    hold(true); await openPanel(); var a, n, b, s, c, ax = jQuery.ajax;
    function eye(id) { clickEl(document.querySelector('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-priv-btn')); return sleep(500); }
    await pedit('902'); pput('Budget: 60k'); await pedit('905'); await eye('902'); await pedit('902'); s = ps(); n = await psend(); b = held[n].body;
    rec('FP-panel', b.note_id === '902' && b.note_text === 'Budget: 60k' && b.expect_private === undefined, s + ', sent expect_private ' + b.expect_private);
    await ok(n); await sleep(200); await eye('902');
    await preply('902'); pput('For all of you');
    // (typing counts 250 ms after it, so the list comes 600 ms late)
    jQuery.ajax = function (a) {
      var u = String((typeof a === 'string' ? a : (a || {}).url) || ''), me = this, all = arguments, d;
      if (!/action=list/.test(u)) return ax.apply(me, all);
      jQuery.ajax = ax; d = jQuery.Deferred(); pput('For all of you, and more'); setTimeout(function () { ax.apply(me, all).then(d.resolve, d.reject); }, 600); return d.promise();
    };
    await eye('902'); jQuery.ajax = ax; await sleep(700); s = pnl().line; n = await psend(); b = held[n].body;
    rec('FP-typed', s === NOWALL && b.note_text === 'For all of you, and more' && b.expect_private === 0, JSON.stringify(s) + ', sent ' + JSON.stringify(b.note_text) + ', expect_private ' + b.expect_private);
    await ok(n); await shutPanel(); await flip(true);
    // a card: the edit waits beside another note's, and with the row's drafts
    c = await openCard(K3, true); await editIt('902'); put(c, 'Budget: 70k'); await editIt('905'); clickEl(item('902').querySelector('.journal-rownote-priv-btn')); await sleep(500); await editIt('902'); s = said(c); n = await send(c); b = held[n].body;
    rec('FP-card', b.note_id === '902' && b.note_text === 'Budget: 70k' && b.expect_private === undefined, s + ', sent expect_private ' + b.expect_private);
    await ok(n); await flip(true);
    // ...a reply that waits with the row's drafts, its card closed: the thread is made visible from another card of that row
    await replyIt('902'); put(c, 'For all of you, two'); await shut(); a = drawInline(K3); clickEl(a.querySelector('.journal-rownote-item[data-note-id="902"] .journal-rownote-priv-btn')); await sleep(500); c = await openCard(K3, true); s = ln(c); n = await send(c); b = held[n].body;
    rec('FP-draft', b.parent_id === '902' && b.note_text === 'For all of you, two' && b.expect_private === 0, JSON.stringify(s) + ', sent expect_private ' + b.expect_private);
  };
  // Save as Copy with an edit put aside behind a reply: the copy lacks both notes, and the words stay
  S.copyaside = async function () {
    hold(true); await openPanel(); var l, s;
    await pedit('802'); pput('Budget thirteen'); await preply('901'); await toCopy('jrcopy'); await sleep(400); l = pnl(); s = ps();
    rec('CA-panel', l.text === 'Budget thirteen' && !pban() && pbtn() === 'Post Note' && l.status.indexOf('Your edit was not saved, and that note stays with the first report. Your text is in the box: Post Note adds it as a new note.') >= 0, s);
  };
  S['delete'] = async function () {
    await openCard(K3, true);
    var n0 = window.__confirms.length;
    clickEl(item('902').querySelector('.journal-rownote-del'));
    await sleep(200);
    var q = window.__confirms[n0] || '';
    rec('PV-del-private', q === 'Delete this note and its 1 reply (written by someone else)? The whole thread is deleted. It is private, so no copy of its text is kept in the audit log.', JSON.stringify(q));
    await until(function () { return !!item('905'); }, 3000);
    n0 = window.__confirms.length;
    clickEl(item('905').querySelector('.journal-rownote-del'));
    await sleep(200);
    q = window.__confirms[n0] || '';
    rec('PV-del-public', q === 'Delete this note? A copy of its text is kept in the audit log.'   /* (2026-12-18, attsweep #2) its TEXT: a file is never kept */, JSON.stringify(q));
  };

  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
      await sleep(50);
    } catch (e) {
      R.fatal = String((e && e.stack) || e);
    }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__JR_ERR, window.__JR_ERR2].filter(Boolean).join('; ');
    R.missing = window.__JR_MISSING || [];
    window.__JRRESULT = R;
    window.__JRDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
