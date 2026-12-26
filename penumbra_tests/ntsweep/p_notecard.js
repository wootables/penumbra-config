//FIXTURE-BEGIN
    // notecard probes: 25 rows a page (rows 26-36 on page 2); a report with the Notes column alone, two rows sharing a key
    if (/^jump/.test(S)) st.rowsPerPage = '25';
    if (S === 'xnotes' || S === 'xmissing' || S === 'xboth' || S === 'xoff') {
      if (S !== 'xmissing') rows[5]['PROTOCOL NO.'] = rows[4]['PROTOCOL NO.'];
      if (S !== 'xboth') { delete st.viewOptions.journalToggles; delete st.viewOptions.journalFields; }
      if (S === 'xmissing') st.viewOptions.journalKeyColumns = ['GRANT NO.'];
      if (S === 'xoff') st.viewOptions.journalRowNotes = false;
    }
//FIXTURE-END
  // ---- notes-7: the Journal's jump to a row that the filter hides ----
  function jRow(i) { var rs = flatRows(); for (var k = 0; k < rs.length; k++) if (rowIndexOf(rs[k]) === i) return rs[k]; return null; }
  function jInView(el) {
    if (!el || !el.getClientRects().length) return false;
    var r = el.getBoundingClientRect(), w = document.getElementById('results-wrapper'), v = w ? w.getBoundingClientRect() : null;
    var top = Math.max(0, v && v.height ? v.top : 0), bot = Math.min(window.innerHeight, v && v.height ? v.bottom : window.innerHeight);
    return r.top >= top - 1 && r.bottom <= bot + 1 && r.height > 0;
  }
  function jCard() { return document.querySelector('.journal-pvnote-card'); }
  function jCardKey() { var c = jCard(); return c ? c.getAttribute('data-pvn-key') : null; }
  function jState(i) {
    var tr = jRow(i);
    return 'filter "' + $('#tableSearch').val() + '", ' + $('#pageInfo').text() + ', row ' + (i + 1) + (tr ? (tr.classList.contains('search-hidden') ? ' search-hidden' : '') + (tr.style.display === 'none' ? ' not on this page' : ' shown')
      + (jInView(tr) ? ' in view' : ' OUT of view') : ' gone') + ', card ' + (jCardKey() ? JSON.stringify(jCardKey()) : 'none') + ', toast ' + JSON.stringify(toastText());
  }
  async function jOff() { var x = document.querySelector('.journal-pvnote-card .journal-rownote-close'); if (x) clickEl(x); await sleep(80); }
  S.jump = async function () {
    var P = window.Penumbra, r, tr;
    // the control: no filter, a row on page 2
    r = P.revealRowNote(keyOf(29));
    await until(function () { return jCardKey() === keyOf(29) && jInView(jRow(29)); }, 3000);
    rec('J-nofilter', r === true && jCardKey() === keyOf(29) && jInView(jRow(29)) && /Page 2/.test($('#pageInfo').text()), jState(29));
    await jOff();
    // a filter that keeps rows of one title; a row on page 2 it hides
    await search('Alpha');
    var kept = flatRows().filter(function (x) { return !x.classList.contains('search-hidden'); }).length;
    r = P.revealRowNote(keyOf(29));
    await until(function () { return jCardKey() === keyOf(29) && jInView(jRow(29)); }, 4000);
    await sleep(500);
    tr = jRow(29);
    rec('J-page2', kept > 0 && kept < 36 && $('#tableSearch').val() === '' && !!tr && tr.style.display !== 'none' && !tr.classList.contains('search-hidden') && jInView(tr) && /Page 2/.test($('#pageInfo').text()),
        'kept ' + kept + '; ' + jState(29));
    rec('J-page2-card', jCardKey() === keyOf(29), jState(29));
    await jOff();
    // a row on page 1 that the filter hides
    await search('Alpha');
    var sc = document.getElementById('results-wrapper'); if (sc) sc.scrollTop = 0;
    r = P.revealRowNote(keyOf(19));
    await until(function () { return jCardKey() === keyOf(19) && jInView(jRow(19)); }, 4000);
    await sleep(500);
    rec('J-page1', jCardKey() === keyOf(19) && jInView(jRow(19)) && $('#tableSearch').val() === '', jState(19));
    await jOff();
    // from Toggle History: the row's box takes the focus, no card opens
    await search('Alpha');
    r = P.revealRowNote(keyOf(31), { toggleKey: 'toggle1' });
    await until(function () { return document.activeElement && document.activeElement.classList.contains('journal-toggle-box'); }, 4000);
    await sleep(300);
    var ae = document.activeElement;
    rec('J-toggle', !!ae && ae.classList.contains('journal-toggle-box') && ae.getAttribute('data-row-key') === keyOf(31) && !jCard() && jInView(jRow(31)), 'focus on ' + (ae ? ae.className + ' ' + JSON.stringify(ae.getAttribute('data-row-key')) : 'nothing') + '; ' + jState(31));
    // a filter set by the page itself (not typed): cleared and followed too
    $('#tableSearch').val('');
    JR.runTableSearch(); await sleep(400);
    $('#tableSearch').val('Bravo'); JR.runTableSearch(); await sleep(400);
    r = P.revealRowNote(keyOf(30));
    await until(function () { return jCardKey() === keyOf(30) && jInView(jRow(30)); }, 4000);
    await sleep(300);
    rec('J-setfilter', jCardKey() === keyOf(30) && jInView(jRow(30)) && $('#tableSearch').val() === '' && !flatRows().some(function (x) { return x.classList.contains('search-hidden'); }), jState(30));
    await jOff();
    // two jumps, the second before the first is done: the second row is the one shown
    await search('Alpha');
    P.revealRowNote(keyOf(28)); await sleep(5); P.revealRowNote(keyOf(33));
    await until(function () { return jCardKey() === keyOf(33) && jInView(jRow(33)); }, 4000);
    await sleep(400);
    rec('J-twice', jCardKey() === keyOf(33) && jInView(jRow(33)), jState(33));
    await jOff();
    // Rows: None - no table to jump to: the filter stays, and it is said
    await search('Alpha');
    $('#rowsPerPageSelector').append('<option value="none">None</option>').val('none');
    JR.applyPagination(); await sleep(100);
    r = P.revealRowNote(keyOf(29));
    await sleep(600);
    rec('J-none', r === false && $('#tableSearch').val() === 'Alpha' && /The table is hidden \(Rows: None\)/.test(toastText()) && !jCard(), 'returned ' + r + '; ' + jState(29));
  };
  // The card view: the same jump, to a card on another page
  S.jumpcards = async function () {
    var P = window.Penumbra, C = P.cards;
    C.setReport({ title: 'PROTOCOL NO.', fields: ['PROTOCOL TYPE', 'TITLE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(400);
    function card(i) { return document.querySelector('#pnbCardsHost .pnb-card[data-row="' + i + '"]'); }
    function state(i) { var c = card(i); return 'filter "' + $('#tableSearch').val() + '", ' + $('#pageInfo').text() + ', card ' + (i + 1) + ' ' + (c ? 'drawn' + (jInView(c) ? ', in view' : ', out of view') + (c === document.activeElement ? ', focused' : '') : 'not drawn') + ', toast ' + JSON.stringify(toastText()); }
    await search('Alpha');
    var r = P.revealRowNote(keyOf(19));
    await until(function () { return card(19) && card(19) === document.activeElement; }, 5000);
    await sleep(300);
    rec('JC-page1', !!card(19) && card(19) === document.activeElement && $('#tableSearch').val() === '', 'returned ' + r + '; ' + state(19));
    await search('Alpha');
    r = P.revealRowNote(keyOf(29));
    await until(function () { return card(29) && card(29) === document.activeElement; }, 5000);
    await sleep(300);
    rec('JC-page2', !!card(29) && card(29) === document.activeElement && $('#tableSearch').val() === '', 'returned ' + r + '; ' + state(29));
  };
  // For a new finding: no filter, the card view, a row of a page not looked at yet
  S.jumpcards_nofilter = async function () {
    var P = window.Penumbra, C = P.cards;
    C.setReport({ title: 'PROTOCOL NO.', fields: ['PROTOCOL TYPE', 'TITLE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(400);
    var r = P.revealRowNote(keyOf(29));
    await sleep(1500);
    var c = document.querySelector('#pnbCardsHost .pnb-card[data-row="29"]');
    rec('JC-nofilter', !!c && c === document.activeElement, 'returned ' + r + ', ' + $('#pageInfo').text() + ', card 30 ' + (c ? 'drawn' : 'not drawn') + ', toast ' + JSON.stringify(toastText()));
  };
  // ---- x-1: the status bar when the Notes column is hidden ----
  async function sbText() {
    if (!document.getElementById('pnbStatusBar')) { var b = document.createElement('div'); b.id = 'pnbStatusBar'; document.body.appendChild(b); }
    var rc = document.getElementById('resultCount');
    if (rc) { var t = rc.innerHTML; rc.innerHTML = t + ' '; }
    await sleep(500);
    var s = document.getElementById('sbJournalProgress'), v = s && s.querySelector('.sb-val');
    return { text: (s && s.style.display !== 'none' && v) ? v.textContent : '', title: s ? s.title : '' };
  }
  function notesHead() { return !!document.querySelector('#tableHeader th[data-column="__JOURNAL_NOTES"]'); }
  S.xnotes = async function () {
    var s = await sbText();
    rec('X-notesonly', !notesHead() && /^Notes hidden: \d+ rows? shares? a key$/.test(s.text) && / the journal cannot tell them apart: its columns are hidden for this result\.$/.test(s.title), 'Notes column drawn ' + notesHead() + '; status bar ' + JSON.stringify(s));
  };
  S.xmissing = async function () {
    var s = await sbText();
    rec('X-missing', !notesHead() && s.text === 'Notes hidden: no GRANT NO. column in these results' && / the rows cannot be told apart and the journal's columns are hidden\.$/.test(s.title), 'Notes column drawn ' + notesHead() + '; status bar ' + JSON.stringify(s));
  };
  S.xboth = async function () {
    var s = await sbText();
    rec('X-both', !notesHead() && /^Reviewed, Progress, Notes hidden: /.test(s.text), 'Notes column drawn ' + notesHead() + '; status bar ' + JSON.stringify(s));
  };
  S.xoff = async function () {
    var s = await sbText();
    rec('X-off', s.text === '', 'no journal column on: status bar ' + JSON.stringify(s));
  };
  // ---- notes-8 (2): the hover preview of an image ----
  S.hover = async function () {
    var P = window.Penumbra, asked = [], desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    var PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    var give = function (el, url) { if (/action=attachment/.test(url)) { asked.push(url); desc.set.call(el, /note_id=999/.test(url) ? 'data:image/png;base64,AAAA' : PX); } else desc.set.call(el, url); };
    Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: true, get: desc.get, set: function (v) { give(this, String(v)); } });
    // an <img src> written as markup is caught by a watcher (its request goes to the harness's own server, 404: nothing asked twice)
    var mo = new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) {
      if (n.nodeType !== 1) return;
      var im = n.tagName === 'IMG' ? [n] : Array.prototype.slice.call(n.querySelectorAll ? n.querySelectorAll('img') : []);
      im.forEach(function (x) { var u = x.getAttribute('src') || ''; if (/action=attachment/.test(u) && !x.__own) { x.__own = 1; give(x, u); } });
    }); }); });
    mo.observe(document.body, { childList: true, subtree: true });
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:40px;top:60px;z-index:9;background:#fff';
    host.innerHTML = P.journalAttachmentChipHtml(1, 'small.png', 'image/png', 300000, 'aa') + P.journalAttachmentChipHtml(2, 'Scan <b>of</b> award.png', 'image/png', 60 * 1048576, 'bb')
      + P.journalAttachmentChipHtml(3, 'edge.jpg', 'image/jpeg', 9 * 1048576, 'cc') + P.journalAttachmentChipHtml(4, 'old.gif', 'image/gif', null, null) + P.journalAttachmentChipHtml(999, 'broken.png', 'image/png', 1000, 'dd');
    document.body.appendChild(host);
    var chips = host.querySelectorAll('.journal-attach-chip');
    function pop() { var p = document.getElementById('pnbAttachPreviewPop'); return (p && p.style.display !== 'none' && p.childNodes.length) ? p : null; }
    async function over(c) { c.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window })); await until(pop, 1200); await sleep(80); return pop(); }
    async function out(c) { c.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true, view: window, relatedTarget: document.body })); await sleep(260); }
    var p = await over(chips[0]), im = p && p.querySelector('img');
    rec('H-small', !!im && asked.length === 1 && /note_id=1$/.test(asked[0]) && im.getClientRects().length > 0, 'asked ' + JSON.stringify(asked) + ', pop ' + (p ? p.innerHTML.slice(0, 120) : 'none'));
    await out(chips[0]);
    rec('H-gone', !pop(), 'pop ' + (pop() ? 'still there' : 'closed'));
    var n0 = asked.length; p = await over(chips[0]); im = p && p.querySelector('img');
    rec('H-again', !!im && im.naturalWidth > 0, 'the second look: asked ' + (asked.length - n0) + ' more, picture ' + (im ? im.naturalWidth + ' px' : 'none'));
    await out(chips[0]);
    n0 = asked.length; p = await over(chips[1]);
    rec('H-large', !p && asked.length === n0 && !chips[1].classList.contains('is-image'), 'a 60 MB picture has no preview: asked ' + (asked.length - n0) + ', pop ' + (p ? p.innerHTML.slice(0, 120) : 'none'));
    await out(chips[1]);
    n0 = asked.length; p = await over(chips[2]);
    rec('H-under', !!p && !!p.querySelector('img') && asked.length === n0 + 1, 'a 9 MB one: asked ' + (asked.length - n0));
    await out(chips[2]);
    n0 = asked.length; p = await over(chips[3]);
    rec('H-nosize', !!p && !!p.querySelector('img') && asked.length === n0 + 1, 'one of no known size: asked ' + (asked.length - n0));
    await out(chips[3]);
    n0 = asked.length; await over(chips[4]); await sleep(150); await out(chips[4]); await over(chips[4]); await sleep(100); await out(chips[4]);
    rec('H-broken', asked.length === n0 + 2, 'one that failed is asked for again: ' + (asked.length - n0));
    mo.disconnect();
    Object.defineProperty(HTMLImageElement.prototype, 'src', desc);
  };
  // ---- (notebtns) the line under a card's note box after a delete: what it did, not what an edit or an earlier try had said -------------
  S.delsaid = async function () {
    var K = keyOf(2), J = window.__J, real = jQuery.ajax, how = 'ok', sent = [];
    J.notes[K] = [911, 912, 913, 914, 915].map(function (id) { return { ID: id, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K, NOTE_TEXT: 'Note ' + id, CREATED_BY: 'harness', CREATED_AT: '2026-10-01 11:00:00', PARENT_ID: null }; });
    J.notes[K].push({ ID: 916, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K, NOTE_TEXT: 'An answer', CREATED_BY: 'harness', CREATED_AT: '2026-10-01 12:00:00', PARENT_ID: 915 }); J.counts[K] = 6;
    jQuery.ajax = function (a, b) {
      var o = typeof a === 'string' ? jQuery.extend({ url: a }, b || {}) : (a || {}), body = null, d;
      if (/manage_journal\.php/.test(String(o.url || '')) && typeof o.data === 'string') { try { body = JSON.parse(o.data); } catch (e) { body = null; } }
      if (!body || body.action !== 'delete') return real.apply(this, arguments);
      d = jQuery.Deferred(); sent.push(String(body.note_id));
      setTimeout(function () {
        if (how === 'fails') { d.reject({ status: 500, responseJSON: null, responseText: '' }, 'error'); return; }
        if (how === 'refused') { d.resolve({ status: 'error', message: 'Not while it is being filed.' }, 'success', { status: 200 }); return; }
        var gone = [String(body.note_id)].concat((body.reply_ids || []).map(String));
        J.notes[K] = J.notes[K].filter(function (x) { return gone.indexOf(String(x.ID)) < 0; }); J.counts[K] = J.notes[K].length;
        d.resolve({ status: 'success', message: gone.length > 1 ? 'Deleted the note and its 1 reply.' : 'Note deleted.' }, 'success', { status: 200 });
      }, 30);
      return d.promise();
    };
    function card() { return document.querySelector('.journal-pvnote-card'); }
    function line() { var s = card() && card().querySelector('.journal-rownote-status'); return s ? (s.getAttribute('data-kind') || '-') + ': ' + s.textContent : 'no line'; }
    function item(id) { return card() && card().querySelector('.journal-rownote-item[data-note-id="' + id + '"]'); }
    async function del(id, h) { var n = sent.length; how = h; clickEl(item(id).querySelector('.journal-rownote-del')); await until(function () { return sent.length > n; }, 2000); await sleep(350); return line(); }
    await new Promise(function (r) { window.Penumbra.loadJournalRowNotes(r); }); window.Penumbra.revealRowNote(K); await until(function () { return item(911); }, 4000);
    clickEl(item(911).querySelector('.journal-rownote-edit-btn')); await sleep(120);
    var inp = card().querySelector('.journal-rownote-input'); inp.textContent = 'Note 911, edited'; inp.dispatchEvent(new InputEvent('input', { bubbles: true })); await sleep(60);
    clickEl(card().querySelector('.journal-rownote-post')); await until(function () { return /^success: ./.test(line()); }, 3000); var was = line();
    var now = await del(911, 'ok');
    rec('DS-edit', /updated/.test(was) && !item(911) && now === 'success: Note deleted.', was + ' -> ' + now);
    was = await del(912, 'fails'); now = await del(912, 'ok');
    rec('DS-failed', /^error: Could not delete the note/.test(was) && now === 'success: Note deleted.' && !item(912), was + ' -> ' + now);
    was = await del(913, 'refused'); now = await del(913, 'ok');
    rec('DS-refused', was === 'error: Not while it is being filed.' && now === 'success: Note deleted.' && !item(913), was + ' -> ' + now);
    now = await del(915, 'ok');
    rec('DS-thread', now === 'success: Deleted the note and its 1 reply.' && !item(915) && !item(916), now);
    $(card().querySelector('.journal-rownote-status')).attr('data-kind', 'warn').text('Your edit is not saved.');
    now = await del(914, 'ok');
    rec('DS-stays', now === 'warn: Your edit is not saved.' && !item(914), 'a warning about the text in the box: ' + now);
    jQuery.ajax = real;
  };
  // who will see a private note is said under the box: beside it, a long line took the box's width and stretched the buttons
  S.privline = async function () {
    var K = keyOf(2), J = window.__J, JP = window.Penumbra.journalPrivate, p, a, b, L;
    function look() { var o = {}; p = document.querySelector('.journal-pvnote-card .journal-rownote-compose'); [['w', p], ['box', p.querySelector('.journal-rownote-input')], ['post', p.querySelector('.journal-rownote-post')], ['line', p.querySelector('.journal-rownote-privline')]].forEach(function (x) { var r = x[1].getBoundingClientRect(); o[x[0]] = { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; }); return o; }
    function under(o) { return o.line.w >= o.w.w - 4 && o.line.t >= o.box.b && o.line.t >= o.post.b; }
    async function show(id) { var x = document.querySelector('.journal-pvnote-card .journal-rownote-close'); if (x) { clickEl(x); await sleep(150); } window.Penumbra.revealRowNote(K); await until(function () { return document.querySelector('.journal-pvnote-card .journal-rownote-item[data-note-id="' + id + '"]'); }, 4000); await sleep(250); }
    JP.setReady(true); await show(902);
    var tick = document.querySelector('.journal-pvnote-card .journal-private-toggle input'); if (tick.checked) clickEl(tick); await sleep(120); a = look(); clickEl(tick); await sleep(120); b = look();
    rec('PL-tick', b.line.w > 0 && under(b) && b.box.w === a.box.w && b.post.w === a.post.w, 'the box ' + a.box.w + ' -> ' + b.box.w + ' of ' + b.w.w + ', Post ' + a.post.w + ' -> ' + b.post.w + ', the line ' + JSON.stringify(b.line));
    clickEl(tick); await sleep(60);
    // someone not on the access list is named: said under the box as well
    var real = jQuery.ajax, inp = p.querySelector('.journal-rownote-input'), warn, r;
    jQuery.ajax = function (x, y) { var o = typeof x === 'string' ? jQuery.extend({ url: x }, y || {}) : (x || {}), d; if (!/action=check_access/.test(String(o.url || ''))) return real.apply(this, arguments); d = jQuery.Deferred(); setTimeout(function () { d.resolve({ status: 'success', results: { bsmith: { authorized: false, name: 'Bob Smith' } } }); }, 20); return d.promise(); };
    inp.innerHTML = 'Ask <span class="journal-mention-pill" contenteditable="false" data-uid="bsmith" data-user="bsmith" data-username="bsmith">@Bob Smith</span> please'; inp.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await until(function () { return p.querySelector('.journal-rownote-mentionwarn'); }, 3000); await sleep(150); warn = p.querySelector('.journal-rownote-mentionwarn'); r = warn ? warn.getBoundingClientRect() : { top: 0, width: 0 }; b = look();
    rec('PL-warn', !!warn && /^Not on the access list: Bob Smith\./.test(warn.textContent) && b.box.w === a.box.w && b.post.w === a.post.w && r.top >= b.box.b && r.width >= b.w.w - 4, 'the box ' + a.box.w + ' -> ' + b.box.w + ', Post ' + b.post.w + ', the warning ' + (warn ? Math.round(r.width) + ' wide at ' + Math.round(r.top) + ' (the box ends at ' + b.box.b + ')' : 'never came'));
    jQuery.ajax = real; inp.textContent = ''; inp.dispatchEvent(new InputEvent('input', { bubbles: true })); await until(function () { return !p.querySelector('.journal-rownote-mentionwarn'); }, 2000);
    J.notes[K] = [['harness', 'Harness Tester', null], ['kim', 'Kimberley Longname-Anderson', 950], ['pat', 'Patricia Another-Longname', 950]].map(function (x, i) { return { ID: 950 + i, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K, NOTE_TEXT: 'Words ' + i, CREATED_BY: x[0], AUTHOR_NAME: x[1], CREATED_AT: '2026-10-01 11:0' + i + ':00', PARENT_ID: x[2], IS_PRIVATE: '1' }; }); J.counts[K] = 3;
    await new Promise(function (r) { window.Penumbra.loadJournalRowNotes(r); }); await sleep(200); JP.setReady(true); await show(950);
    clickEl(document.querySelector('.journal-pvnote-card .journal-rownote-item[data-note-id="950"] .journal-rownote-reply-btn')); await sleep(300); L = look();
    rec('PL-reply', /^Replying in a private thread: you, Kimberley Longname-Anderson, Patricia Another-Longname\.$/.test(p.querySelector('.journal-rownote-privline').textContent) && under(L) && L.box.w === a.box.w && L.post.w === a.post.w, 'the box ' + L.box.w + ' of ' + L.w.w + ', Post ' + L.post.w + ', the line ' + JSON.stringify(L.line));
  };
