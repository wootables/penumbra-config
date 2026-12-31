// sharednote suite - browser half (2026-11-01). Runs ONE scenario (?scn=) against whichever main.js the page
// loaded and publishes window.__JRRESULT = { scn, asserts: [{id, ok, detail}], errors } + window.__JRDONE.
// The Notes column as a Shared note (?mode=shared): one note a table row, anyone edits it from the text it holds.
//   L-*  the cell          K-*  the note card: Edit, Save, Cancel / Escape     N-*  a row with no note: write one
//   F-*  someone saved first (409)   R-*  clearing it   X-*  copies / downloads / search read its text
//   T-*  the View Options type: saved, restored, needs row notes   I-*  the cards' panel (journalInlineNotes)
//   V-*  what is typed, picked or saved again while a save is on its way (2026-12-23, ntsweep: notes-2)
//   Q-*  the note a box saves to: after a refused file, a cleared note, a deleted one (notes-4)
//   P-*  a save refused after its card closed (notes-5)   Z-*  the x on an older file whose note has replies (notes-6)
//   Y-*  the report saved as a copy with a box open, or with its save on its way
//   C-*  a Discussion report exactly as before (green on the control too)
// GROUND TRUTH: the fake server (harness.html window.__J) and the strings below, written by hand.
(function () {
  var JR = window.__JR || {};
  window.__JRDRV = true;   // (2026-12-23, ntsweep) this file is there (run.py: a page whose scripts did not all load is loaded again)
  var SCN = window.__SCN;
  var R = { scn: SCN, asserts: [] };
  function rec(id, ok, detail) { R.asserts.push({ id: id, ok: !!ok, detail: String(detail == null ? '' : detail) }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  function clickEl(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
  function key(el, k, opts) { el.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts || {}))); }

  var K3 = window.__NOTED, K7 = window.__FILEROW, J = window.__J;
  var BASE3 = 'Follow up\nnext week.';

  function notesTd(rk) {
    var bs = document.querySelectorAll('#resultsTable > tbody > tr > td[data-column="__JOURNAL_NOTES"] .journal-notes-btn');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk) return bs[i].parentNode;
    return null;
  }
  function emptyRowKey() {
    var b = document.querySelector('#resultsTable > tbody > tr > td[data-column="__JOURNAL_NOTES"] .journal-notes-btn:not(.has-notes):not([disabled])');
    return b ? b.getAttribute('data-row-key') : null;
  }
  function card() { return document.querySelector('.journal-pvnote-card'); }
  function box() { var c = card(); return c ? c.querySelector('.pnb-sharednote') : null; }
  function ta() { var b = box(); return b ? b.querySelector('.pnb-sharednote-input') : null; }
  // (sharedmention, 2026-11-01) the box is the note composer's mention field: its text through getText / setText
  function val(el) { return !el ? null : (el._mentionMf ? el._mentionMf.getText() : (el.tagName === 'TEXTAREA' ? el.value : el.textContent)); }   // (a textarea: the build before)
  function setVal(el, t) { if (el._mentionMf) el._mentionMf.setText(t); else if (el.tagName === 'TEXTAREA') el.value = t; else el.textContent = t; }
  function preview(rk) { var td = notesTd(rk), p = td && td.querySelector('.journal-notes-preview'); return p ? p.textContent : null; }
  function count(rk) { var td = notesTd(rk), c = td && td.querySelector('.journal-notes-count'); return c ? c.textContent : null; }
  function lastPost() { return J.posts.length ? J.posts[J.posts.length - 1] : null; }
  async function openCard(rk) {
    var td = notesTd(rk);
    if (!td) throw new Error('no notes cell for ' + rk);
    clickEl(td.querySelector('.journal-notes-btn'));
    await until(function () { var c = card(); return c && c.getAttribute('data-pvn-key') === rk; }, 3000);
    await sleep(150);
    return card();
  }
  async function save() { clickEl(box().querySelector('.pnb-sharednote-save')); await sleep(250); await until(function () { return !box() || !box()._snSaving; }, 3000); await sleep(250); }
  async function boot() {
    await until(function () { return window.__queryDone >= 1 && (window.__JR_HIDES || 0) >= 1; }, 60000);
    await sleep(300);
    await until(function () { return !window.__jPending; }, 15000);
    await sleep(700);
  }

  var S = {};
  // ---- the cell --------------------------------------------------------------------------------
  S.cell = async function () {
    rec('L-preview', preview(K3) === 'Follow up · next week.', 'K3 (its newest root note, line breaks as ·): ' + JSON.stringify(preview(K3)));
    rec('L-nocount', count(K3) === '', 'no count on a Shared note: ' + JSON.stringify(count(K3)));
    var b = notesTd(K3).querySelector('.journal-notes-btn');
    rec('L-tip', (b.getAttribute('aria-label') || '') === 'This row\'s note - click to see or edit it: Follow up · next week.', b.getAttribute('aria-label'));
    var ek = emptyRowKey(), eb = ek && notesTd(ek).querySelector('.journal-notes-btn');
    rec('L-empty', !!eb && eb.getAttribute('aria-label') === 'Write this row\'s note' && !notesTd(ek).querySelector('.journal-notes-preview'), eb && eb.getAttribute('aria-label'));
  };
  // ---- the card: view, Edit, Save ----------------------------------------------------------------
  S.card = async function () {
    await openCard(K3);
    var b = box();
    var txt = b && b.querySelector('.pnb-sharednote-text'), meta = b && b.querySelector('.pnb-sharednote-meta');
    rec('K-view', !!txt && txt.innerHTML === 'Follow up<br>next week.' && !card().querySelector('.journal-rownote-item') && !card().querySelector('.journal-rownote-input'),
        'the one note, line breaks kept, no thread / composer: ' + (txt && txt.innerHTML));
    rec('K-meta', !!meta && /^Last edited by Lee Roe, /.test(meta.textContent), meta && meta.textContent);
    var eb = b && b.querySelector('.pnb-sharednote-editbtn');
    rec('K-editbtn', !!eb && document.activeElement === eb && !ta(), 'opens on its Edit (focused), no box yet');
    clickEl(eb); await sleep(100);
    rec('K-box', !!ta() && val(ta()) === BASE3 && document.activeElement === ta() && b.classList.contains('is-editing'), 'Edit: a box holding the note, focused: ' + JSON.stringify(ta() && val(ta())));
    setVal(ta(), 'Follow up\nnext week.\nphone: 555-0100');
    await save();
    var p = lastPost();
    rec('K-post', !!p && p.action === 'edit' && String(p.note_id) === '902' && p.base_text === BASE3 && p.note_text === 'Follow up\nnext week.\nphone: 555-0100',
        'the edit carries the text it started from: ' + JSON.stringify(p));
    rec('K-after', !ta() && !!box() && box().querySelector('.pnb-sharednote-text').innerHTML === 'Follow up<br>next week.<br>phone: 555-0100'
        && /^Last edited by Kim Lo, /.test(box().querySelector('.pnb-sharednote-meta').textContent), 'saved: the box closes, the card shows it, as Kim\'s');
    await until(function () { return preview(K3) === 'Follow up · next week. · phone: 555-0100'; }, 2000);
    rec('K-cell', preview(K3) === 'Follow up · next week. · phone: 555-0100', 'the cell follows: ' + JSON.stringify(preview(K3)));
  };
  S.cancel = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    setVal(ta(), 'not this');
    key(ta(), 'Escape'); await sleep(120);
    rec('K-esc', !!card() && !ta() && J.posts.length === 0, 'Escape in the box cancels the edit, the card stays: card ' + !!card() + ' box ' + !!ta());
    rec('K-esc-focus', document.activeElement === box().querySelector('.pnb-sharednote-editbtn'), 'the focus back on Edit');
    clickEl(card().querySelector('.journal-rownote-close')); await sleep(120);
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    setVal(ta(), 'typed, then closed');
    clickEl(card().querySelector('.journal-rownote-close')); await sleep(120);
    await openCard(K3);
    rec('K-draft', !!ta() && val(ta()) === 'typed, then closed' && J.posts.length === 0, 'a card closed mid-edit: back on the next open, unsaved: ' + JSON.stringify(ta() && val(ta())));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await sleep(80);
    clickEl(card().querySelector('.journal-rownote-close')); await sleep(120);
    await openCard(K3);
    rec('K-cancel', !ta() && J.posts.length === 0, 'Cancel drops it: the next open is on the note');
  };
  // ---- a row with no note -----------------------------------------------------------------------
  S.blank = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    rec('N-open', !!ta() && val(ta()) === '' && document.activeElement === ta(), 'a row with no note opens on the box');
    setVal(ta(), 'address: 12 Elm St\nphone: 555-0100');
    key(ta(), 'Enter', { ctrlKey: true }); await sleep(300);
    await until(function () { return !box() || !box()._snSaving; }, 3000); await sleep(250);
    var p = lastPost();
    rec('N-post', !!p && p.action === 'add' && p.scope === 'row' && p.row_key === ek && p.note_text === 'address: 12 Elm St\nphone: 555-0100' && !('base_text' in p),
        'Ctrl+Enter: the row\'s first note is added: ' + JSON.stringify(p));
    await until(function () { return preview(ek) === 'address: 12 Elm St · phone: 555-0100'; }, 2000);
    rec('N-cell', preview(ek) === 'address: 12 Elm St · phone: 555-0100' && !ta(), 'the cell shows it: ' + JSON.stringify(preview(ek)));
  };
  // ---- mentions in the box (sharedmention) ----------------------------------------------------------
  S.mention = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    var t = ta();
    rec('M-field', !!t && t.isContentEditable && !!t._mentionMf && t.classList.contains('journal-note-input'), 'the box is the composer\'s mention field');
    t.innerHTML = 'call <span class="journal-mention-pill" contenteditable="false" data-uid="pat">Pat Doe</span> about it';
    await save();
    var p = lastPost();
    rec('M-post', !!p && p.note_text === 'call @pat about it' && JSON.stringify(p.mentions) === '[{"user":"pat","name":""}]', 'a picked name goes as @uid, and is mentioned: ' + JSON.stringify(p));
    await sleep(300);
    var pill = box().querySelector('.pnb-sharednote-text .journal-mention-chip');   // the note's text shows a chip (the editor, a pill)
    rec('M-view', !!pill && pill.getAttribute('data-uid') === 'pat', 'the note shows the mention as a chip');
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_AT = moment().add(3, 'minutes').format('YYYY-MM-DD HH:mm:ss'); } }); };
    setVal(ta(), 'mine');
    await save();
    var st = box().querySelector('.pnb-sharednote-status');
    rec('M-clock', !!st && /^Changed by Pat Doe just now: /.test(st.textContent), 'a server clock ahead of the page\'s reads as now: ' + (st && st.textContent));
  };
  // ---- files (sharedfiles) ------------------------------------------------------------------------------------
  function mkFile(name, type, size) { return new File([new Uint8Array(size || 10)], name, { type: type || 'application/pdf' }); }
  function pick(input, files) { var dt = new DataTransfer(); files.forEach(function (f) { dt.items.add(f); }); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); }
  function staged() { var b = box(); return b ? Array.prototype.map.call(b.querySelectorAll('.pnb-sharednote-pick'), function (x) { return x.firstChild.textContent.trim(); }) : []; }
  function setNames() { var b = box(); return b ? Array.prototype.map.call(b.querySelectorAll('.pnb-sharednote-files-set .pnb-sharednote-file'), function (x) { return x.querySelector('.journal-attach-name').textContent.trim() + (x.querySelector('.pnb-sharednote-filedel') ? ' x' : ''); }) : []; }
  function rightOf(a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.left >= rb.right - 1 && ra.top < rb.bottom && ra.bottom > rb.top; }
  S.files = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    var at = box().querySelector('.pnb-sharednote-attach'), sv = box().querySelector('.pnb-sharednote-save');
    rec('G-row', !!at && rightOf(at, ta()) && rightOf(sv, ta()) && at.getBoundingClientRect().top < sv.getBoundingClientRect().top, 'Attach over Save, both on the box\'s right');
    var inp = box().querySelector('.pnb-sharednote-files');
    pick(inp, [mkFile('budget.pdf'), mkFile('map.png', 'image/png'), mkFile('virus.exe', 'application/octet-stream')]); await sleep(80);
    var st = box().querySelector('.pnb-sharednote-status');
    rec('G-staged', JSON.stringify(staged()) === '["budget.pdf","map.png"]' && /virus\.exe/.test(st.textContent), 'two picked, the .exe refused out loud: ' + JSON.stringify(staged()) + ' / ' + st.textContent);
    clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="1"]')); await sleep(50);
    rec('G-unpick', JSON.stringify(staged()) === '["budget.pdf"]', JSON.stringify(staged()));
    pick(inp, [mkFile('photo.jpg', 'image/jpeg')]); await sleep(50);
    setVal(ta(), 'Follow up\nnext week.\nsee the files');
    var n0 = J.posts.length;
    await save(); await sleep(600);
    var ps = J.posts.slice(n0);
    rec('G-post', ps.length === 3 && ps[0].action === 'edit' && ps[0].base_text === BASE3 && ps[1].parent_id === '902' && ps[1].attachment.name === 'budget.pdf' && ps[2].parent_id === '902' && ps[2].attachment.name === 'photo.jpg' && ps[1].note_text === '',
        'the text, then each file as a reply to the note: ' + JSON.stringify(ps.map(function (x) { return [x.action, x.parent_id || '', x.attachment ? x.attachment.name : '']; })));
    await until(function () { return setNames().length === 2; }, 2000);
    rec('G-set', !ta() && JSON.stringify(setNames()) === '["budget.pdf x","photo.jpg x"]', 'the box closed; the row\'s files, each removable by its author: ' + JSON.stringify(setNames()));
    await until(function () { return /\[2 files\]$/.test(preview(K3) || ''); }, 2000);
    rec('G-cell', preview(K3) === 'Follow up · next week. · see the files · [2 files]', JSON.stringify(preview(K3)));
    clickEl(box().querySelector('.pnb-sharednote-file .pnb-sharednote-filedel')); await sleep(400);
    await until(function () { return setNames().length === 1; }, 2000);
    var dp = J.posts[J.posts.length - 1];
    rec('G-remove', dp.action === 'delete' && JSON.stringify(dp.reply_ids) === '[]' && JSON.stringify(setNames()) === '["photo.jpg x"]' && /budget\.pdf/.test(window.__confirms[window.__confirms.length - 1] || ''), 'x asks, then deletes that file\'s note: ' + JSON.stringify(dp) + ' ' + JSON.stringify(setNames()));
  };
  S.filesonly = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    pick(box().querySelector('.pnb-sharednote-files'), [mkFile('scan1.pdf'), mkFile('scan2.pdf')]); await sleep(80);
    var n0 = J.posts.length;
    await save(); await sleep(600);
    var ps = J.posts.slice(n0);
    rec('H-first', ps.length === 2 && ps[0].action === 'add' && !ps[0].parent_id && ps[0].attachment.name === 'scan1.pdf' && ps[1].parent_id && ps[1].parent_id === String(5000 + n0 + 1) && ps[1].attachment.name === 'scan2.pdf',
        'no note yet: the first file IS the note, the second answers it: ' + JSON.stringify(ps.map(function (x) { return [x.action, x.parent_id || '', x.attachment ? x.attachment.name : '']; })));
    // (ntsweep) the first file, the row's note, carries the row it is on, as a note of text does; one that answers it needs none
    var hs = null; try { hs = JSON.parse(ps[0].row_snapshot); } catch (e) { }
    rec('H-snap', !!hs && ek.split(window.__SEP).every(function (v) { return Object.keys(hs).some(function (k) { return hs[k] === v; }); }) && !('row_snapshot' in ps[1]), JSON.stringify(ps[0].row_snapshot) + ' / ' + JSON.stringify(ps[1].row_snapshot));
    await until(function () { return setNames().length === 2; }, 2000);
    rec('H-set', JSON.stringify(setNames()) === '["scan1.pdf","scan2.pdf x"]' && !box().querySelector('.pnb-sharednote-text'), 'no text; the note\'s own file stays with the note: ' + JSON.stringify(setNames()));
    rec('H-cell', preview(ek) === '[2 files]', JSON.stringify(preview(ek)));   // (2026-12-18, attsweep #5) the note's own file counts with the rest
  };
  S.paste = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    var t = ta(); t.focus();
    var dt = new DataTransfer(); dt.items.add(mkFile('image.png', 'image/png'));
    t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); await sleep(120);
    rec('G-paste', staged().length === 1 && /^pasted-\d{4}-\d\d-\d\d-\d{4}\.png$/.test(staged()[0]) && val(ta()) === BASE3, 'a pasted image joins the picked files, renamed; the text as it was: ' + JSON.stringify(staged()));
    var rc = ta().getBoundingClientRect();   // the drop's point: on the box (the page reads where it lands from the card's own box)
    var dt2 = new DataTransfer(); dt2.items.add(mkFile('dropped.xlsx', 'application/vnd.ms-excel')); dt2.items.add(mkFile('dropped2.csv', 'text/csv'));
    var x = rc.left + 20, y = rc.top + 10;
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt2, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt2, clientX: x, clientY: y, bubbles: true, cancelable: true })); await sleep(120);
    rec('G-drop', JSON.stringify(staged().slice(1)) === '["dropped.xlsx","dropped2.csv"]', 'files dropped on the card join them, every one: ' + JSON.stringify(staged()) + ' | at ' + Math.round(x) + ',' + Math.round(y) + ' card ' + getComputedStyle(card()).visibility + ' types ' + JSON.stringify(Array.from(dt2.types)));
    J.failFile = 'dropped2.csv';
    await save(); await sleep(600);
    var st = box() && box().querySelector('.pnb-sharednote-status');
    rec('G-fail', !!ta() && JSON.stringify(staged()) === '["dropped2.csv"]' && !!st && /dropped2\.csv/.test(st.textContent) && st.getAttribute('data-kind') === 'error',
        'a file refused stays picked with its reason; the others are in: ' + JSON.stringify(staged()) + ' / ' + (st && st.textContent));
  };
  // (2026-12-30, nofiles) "Allow file attachments" saved off while the card was open: one file is refused for all of them; then the page's own switch
  S.nofiles = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    pick(box().querySelector('.pnb-sharednote-files'), [mkFile('a.pdf'), mkFile('b.pdf'), mkFile('c.pdf')]); await sleep(80);
    setVal(ta(), 'words that stay');
    J.failFile = 'a.pdf'; J.failWith = { status: 'error', code: 'nofiles', message: 'This report does not take files, so the note was not saved.' };
    var n0 = J.posts.length; await save(); await sleep(600);
    var st = box().querySelector('.pnb-sharednote-status'), w = st ? st.textContent : '', ps = J.posts.slice(n0).map(function (x) { return x.action + (x.attachment ? ' ' + x.attachment.name : ''); });
    rec('NF-one', ps.join() === 'edit,add a.pdf' && staged().length === 3, ps.join() + ' ' + staged().join());
    rec('NF-words', /^Your text is saved\./.test(w) && /does not take files/.test(w) && /Take them out of the note first\.$/.test(w) && !/retry/.test(w), w);
    while (box().querySelector('.pnb-sharednote-unpick')) { clickEl(box().querySelector('.pnb-sharednote-unpick')); await sleep(40); }
    J.failFile = null; await save(); await sleep(300); rec('NF-out', !ta() && setNames().length === 0, String(!!ta()) + ' ' + setNames().join());
    window._penumbraJournalNoFiles = true; document.body.classList.add('pnb-no-files');
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    var at = box().querySelector('.pnb-sharednote-attach'), dt = new DataTransfer(), rc = ta().getBoundingClientRect(); dt.items.add(mkFile('d.pdf'));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: rc.left + 20, clientY: rc.top + 10, bubbles: true, cancelable: true })); await sleep(120);
    st = box().querySelector('.pnb-sharednote-status');
    rec('NF-off', !at.getClientRects().length && !/drop or paste/.test(ta().getAttribute('data-placeholder')) && staged().length === 0 && /d\.pdf.*does not take files/.test(st.textContent), st.textContent + ' | ' + ta().getAttribute('data-placeholder'));
  };
  S.layout = async function () {
    await openCard(K3);
    var c = card(), inp = c.querySelector('.journal-rownote-input'), at = c.querySelector('.journal-rownote-compose .journal-attach-btn'), po = c.querySelector('.journal-rownote-post');
    rec('C-layout', !!inp && !!at && !!po && rightOf(at, inp) && rightOf(po, inp) && at.getBoundingClientRect().top < po.getBoundingClientRect().top, 'Discussion: Attach over Post on the box\'s right, as in the journal panel');
    // the cards' notes panel (a card ~340px wide): Discussion's composer, then a Shared note's box
    var I = window.Penumbra.journalInlineNotes, host = document.createElement('div');
    host.id = 'pnbCardsHost'; host.style.cssText = 'position:fixed;left:10px;top:10px;width:340px;background:#fff;z-index:99999';
    host.className = 'is-large';   // (cfb8) a Large card: the buttons beside the box (a Medium card's go under it: the -medium checks)
    function under(x, i) { return !!x && !!i && x.getBoundingClientRect().top >= i.getBoundingClientRect().bottom - 1; }
    document.body.appendChild(host);
    host.innerHTML = I.html(K3, 'Notes'); var p = host.firstChild; I.compose(p, ''); await sleep(120);
    var i2 = p.querySelector('.journal-rownote-input'), a2 = p.querySelector('.journal-attach-btn'), c2 = p.querySelector('.journal-rownote-inlinecancel'), p2 = p.querySelector('.journal-rownote-post');
    rec('C-layout-card', !!i2 && !!a2 && !!c2 && !!p2 && rightOf(a2, i2) && rightOf(c2, i2) && rightOf(p2, i2) && a2.getBoundingClientRect().top < c2.getBoundingClientRect().top && c2.getBoundingClientRect().top < p2.getBoundingClientRect().top,
        'a card\'s composer: Attach over Cancel over Post on the box\'s right');
    // (cfb8, the user: on a Medium card the box beside its buttons was too narrow) a Medium card (no size class): the box the
    // card's width, its buttons across under it - Attach on the left, Cancel and Post on the right, one line
    host.className = ''; await sleep(80);
    rec('C-layout-medium', under(a2, i2) && under(c2, i2) && under(p2, i2) && Math.abs(c2.getBoundingClientRect().top - p2.getBoundingClientRect().top) < 3 && Math.abs(a2.getBoundingClientRect().top - p2.getBoundingClientRect().top) < 3
        && a2.getBoundingClientRect().right < c2.getBoundingClientRect().left && c2.getBoundingClientRect().right <= p2.getBoundingClientRect().left + 1 && i2.getBoundingClientRect().width > 300,
        'a Medium card\'s composer: the box the card\'s width, Attach / Cancel / Post across under it');
    host.className = 'is-large';
    I.close(p, false);
    var sh = document.getElementById('journalNotesModeShared'); sh.checked = true; sh.dispatchEvent(new Event('change', { bubbles: true })); await sleep(300);
    host.innerHTML = I.html(K3, 'Notes'); p = host.firstChild; I.compose(p, ''); await sleep(120);
    var i3 = p.querySelector('.pnb-sharednote-input'), a3 = p.querySelector('.pnb-sharednote-attach'), s3 = p.querySelector('.pnb-sharednote-save');
    rec('G-layout-card', !!i3 && !!a3 && !!s3 && rightOf(a3, i3) && rightOf(s3, i3), 'a Shared note in a card: Attach and Save on the box\'s right');
    host.className = ''; await sleep(80);   // (cfb8) a Medium card: Attach and Save under the box, Attach on the left
    rec('G-layout-medium', under(a3, i3) && under(s3, i3) && a3.getBoundingClientRect().right < s3.getBoundingClientRect().left && i3.getBoundingClientRect().width > 300, 'a Shared note in a Medium card: Attach and Save under the box');
    host.className = 'is-large';
    I.close(p, false); host.remove();
  };
  // ---- a small card's Edit opens its details (sharedcard) ------------------------------------------------------
  // window.Penumbra.cards stands in for penumbra_cards.js's two calls the page makes: size() and openDetails(card),
  // which draws #pnbCardDetails with the row's notes panel (.pnb-cdet-notes), as the card module does.
  S.smallcard = async function () {
    var I = window.Penumbra.journalInlineNotes, keep = window.Penumbra.cards, size = 'standard';
    window.Penumbra.cards = { size: function () { return size; }, openDetails: function (card) {
      var dl = document.getElementById('pnbCardDetails');
      if (!dl) { dl = document.createElement('div'); dl.id = 'pnbCardDetails'; dl.style.cssText = 'position:fixed;left:400px;top:10px;width:500px;background:#fff;z-index:99999'; document.body.appendChild(dl); }
      dl.innerHTML = '<div class="pnb-cdet-notes">' + I.html(K3, 'Notes') + '</div>';
      return true;
    } };
    var host = document.createElement('div'); host.style.cssText = 'position:fixed;left:10px;top:10px;width:340px;background:#fff;z-index:99999';
    document.body.appendChild(host);
    function cardBox() { host.innerHTML = '<div class="pnb-card"><div class="pnb-card-notes">' + I.html(K3, 'Notes') + '</div></div>'; return host.querySelector('.pnb-sharednote'); }
    function detBox() { var dl = document.getElementById('pnbCardDetails'); return dl ? dl.querySelector('.pnb-cdet-notes .pnb-sharednote') : null; }
    function reset() { var dl = document.getElementById('pnbCardDetails'); if (dl) dl.remove(); }
    var res = {};
    for (var k = 0; k < 2; k++) {
      size = k ? 'compact' : 'standard'; reset();
      var cb = cardBox();
      clickEl(cb.querySelector('.pnb-sharednote-editbtn')); await sleep(150);
      var db = detBox();
      res[size] = !!db && db.classList.contains('is-editing') && !!db.querySelector('.pnb-sharednote-input') && !cb.classList.contains('is-editing') && document.activeElement === db.querySelector('.pnb-sharednote-input');
      if (db) I.close(db, false);
    }
    rec('S-standard', res.standard, 'a standard card\'s Edit: its details open, the box editing there (focused), not on the card');
    rec('S-compact', res.compact, 'a compact card\'s Edit: the same');
    size = 'large'; reset();
    var cl = cardBox();
    clickEl(cl.querySelector('.pnb-sharednote-editbtn')); await sleep(150);
    rec('S-large', !detBox() && cl.classList.contains('is-editing'), 'a large card edits in place');
    I.close(cl, false);
    size = 'standard'; reset();
    var cc = cardBox();
    var ok = I.compose(cc, 'from the menu'); await sleep(150);
    var dc = detBox();
    rec('S-compose', ok === true && !!dc && dc.classList.contains('is-editing') && /from the menu$/.test(val(dc.querySelector('.pnb-sharednote-input'))), 'the card menu\'s Edit this card\'s note: in the details too, with its text');
    if (dc) I.close(dc, false);
    size = 'standard'; reset();
    var cd = cardBox();
    cd.querySelector('.pnb-sharednote-text').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window })); await sleep(150);
    rec('S-dblclick', !!detBox() && detBox().classList.contains('is-editing'), 'a double-click on the note: the same');
    reset(); host.remove(); window.Penumbra.cards = keep;
  };
  // ---- someone saved first ------------------------------------------------------------------------
  S.conflict = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    setVal(ta(), 'mine');
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_BY = 'pat'; n.CREATED_AT = '2026-11-01 11:58:00'; } }); };
    await save();
    var st = box().querySelector('.pnb-sharednote-status');
    rec('F-word', !!st && st.getAttribute('data-kind') === 'warn' && /^Changed by Pat Doe .*Save again to replace it with yours, or Cancel to keep theirs\.$/.test(st.textContent), st && st.textContent);
    await until(function () { var t = box().querySelector('.pnb-sharednote-text'); return t && t.textContent === 'pat changed it'; }, 2000);
    rec('F-theirs', box().querySelector('.pnb-sharednote-text').textContent === 'pat changed it' && !!ta() && val(ta()) === 'mine',
        'theirs above, mine kept in the box: ' + JSON.stringify(box().querySelector('.pnb-sharednote-text').textContent) + ' / ' + JSON.stringify(ta() && val(ta())));
    await save();
    var p = lastPost();
    rec('F-again', !!p && p.base_text === 'pat changed it' && p.note_text === 'mine' && !ta(), 'Save again replaces theirs, from their text: ' + JSON.stringify(p));
  };
  // ---- a save on its way (2026-12-23, ntsweep) -------------------------------------------------------------------
  // J.hold keeps the named actions' answers back until J.release(): the save is on its way as long as a scenario needs it.
  function status() { var b = box(), s = b && b.querySelector('.pnb-sharednote-status'); return s ? s.textContent : ''; }
  function kind() { var b = box(), s = b && b.querySelector('.pnb-sharednote-status'); return s ? s.getAttribute('data-kind') : null; }
  function wordKind() { var b = box(), s = b && b.querySelector(':scope > .journal-rownote-status'); return s ? s.getAttribute('data-kind') : null; }
  function word() { var b = box(), s = b && b.querySelector(':scope > .journal-rownote-status'); return s ? s.textContent : ''; }   // what a closed box says
  function toasts() { return document.getElementById('action_overlay').textContent.replace(/\s+/g, ' '); }
  function above() { var t = box() && box().querySelector('.pnb-sharednote-text'); return t ? t.textContent : null; }
  function boxText() { return ta() ? val(ta()) : null; }   // null: no box open
  function said() { return JSON.stringify(boxText()) + ' over ' + JSON.stringify(above()) + ' ' + JSON.stringify(ta() ? staged() : null) + ' ' + status(); }
  function pickFiles() { pick(box().querySelector('.pnb-sharednote-files'), [].slice.call(arguments).map(function (n) { return /\.exe$/.test(n) ? mkFile(n, 'application/octet-stream') : mkFile(n); })); return sleep(50); }
  function unpick(i) { clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="' + i + '"]')); return sleep(30); }
  function again() { if (ta()) key(ta(), 'Enter', { ctrlKey: true }); return sleep(30); }   // Ctrl+Enter
  function sent(n0) { return JSON.stringify(J.posts.slice(n0).map(function (x) { return [x.action, x.action === 'edit' ? x.note_id : (x.parent_id || ''), x.attachment ? x.attachment.name : x.note_text].concat(x.action === 'edit' ? [x.base_text] : []); })); }
  function rootOf(rk) { var r = (J.notes[rk] || []).filter(function (n) { return n.PARENT_ID == null; }); return r.length ? r[r.length - 1] : null; }
  function rootText(rk) { var r = rootOf(rk); return r ? r.NOTE_TEXT : null; }
  function gone(rk) { delete J.notes[rk]; delete J.counts[rk]; }   // a colleague deletes the row's note
  async function edit(rk) {   // the row's box, open
    var c = card();
    if (!c || c.getAttribute('data-pvn-key') !== rk) await openCard(rk);
    if (!ta()) { clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(100); }
  }
  async function shut() { if (card()) clickEl(card().querySelector('.journal-rownote-close')); await sleep(80); }
  async function press(what) { J.hold = what; clickEl(box().querySelector('.pnb-sharednote-save')); await until(function () { return J.held.length > 0; }, 3000); await sleep(40); }   // Save, its answer held back
  async function land(hold) {   // the answers come; hold: what to keep back next
    J.release(hold);
    if (hold) { await until(function () { return J.held.length > 0; }, 3000); await sleep(40); return; }
    await sleep(120); await until(function () { return !box() || !box()._snSaving; }, 4000); await sleep(300);
  }
  async function saveIf() { if (ta()) { await save(); await sleep(200); } }

  S.held = async function () {
    await edit(K3);
    setVal(ta(), 'New text'); await pickFiles('big.pdf');
    await press(['add']);   // the text is in, the file on its way
    setVal(ta(), 'New text\nphone: 555-0100'); await pickFiles('second.pdf');
    await land();
    rec('V-typed', boxText() === 'New text\nphone: 555-0100' && JSON.stringify(staged()) === '["second.pdf"]', 'typed and picked while the file was sent: still in the box: ' + said());
    rec('V-word', status() === 'The note and its files are saved. What you added since is not: Save again.' && kind() === 'warn', kind() + ' ' + status());
    rec('V-above', !!ta() && above() === 'New text' && setNames().join() === 'big.pdf x' && !box().querySelector('.pnb-sharednote-save').disabled, 'above it, what was saved: ' + JSON.stringify(above()) + ' ' + setNames());
    var n0 = J.posts.length;
    await saveIf();
    rec('V-next', sent(n0) === JSON.stringify([['edit', '902', 'New text\nphone: 555-0100', 'New text'], ['add', '902', 'second.pdf']]) && !ta() && setNames().length === 2,
        'the next Save starts from the text that is in: ' + sent(n0) + ' ' + setNames());
  };
  S.heldtext = async function () {
    await edit(K3);
    setVal(ta(), 'One'); J.mr = [{ user: 'pat', authorized: true, emailed: true }];
    await press(['edit']);
    setVal(ta(), 'One\nTwo');
    await land();
    rec('V-text', boxText() === 'One\nTwo' && above() === 'One' && status() === 'The note is saved. What you added since is not: Save again. 1 person was notified by email.', said());
    var n0 = J.posts.length;
    await saveIf();
    rec('V-text-next', sent(n0) === JSON.stringify([['edit', '902', 'One\nTwo', 'One']]) && !ta() && word() === '', sent(n0) + ' ' + word());
    // nothing new: the box closes as it did
    await edit(K3); setVal(ta(), 'Three'); J.mr = [{ user: 'pat', authorized: false, emailed: false }];
    await press(['edit']); await land();
    rec('V-same', !ta() && above() === 'Three' && word().indexOf('1 of the mentioned people is not on the access list') === 0, said() + ' ' + word());
  };
  // e-mails that were not sent are said, as the note card says them
  S.unsent = async function () {
    var LIM = 'Mention e-mails are limited to 60 an hour per person: 2 of the people mentioned here were not e-mailed. The note is saved.';
    await edit(K3); setVal(ta(), 'One'); J.mr = [{ user: 'pat', authorized: false, emailed: false, skipped: 'no_access' }]; J.mn = LIM;
    await save(); await sleep(200);
    var st = box().querySelector(':scope > .journal-rownote-status');
    rec('M-unsent', !ta() && word() === '1 of the mentioned people is not on the access list, so was not emailed and cannot open the report. ' + LIM && st.getAttribute('data-kind') === 'warn', word());
    await edit(K3); setVal(ta(), 'Two'); J.mn = LIM; await save(); await sleep(200);
    st = box().querySelector(':scope > .journal-rownote-status');
    rec('M-limit', !ta() && word() === LIM && st.getAttribute('data-kind') === 'warn', word());
  };
  S.heldfail = async function () {
    await edit(K3);
    await pickFiles('big.pdf'); J.failFile = 'big.pdf';
    await press(['add']);
    await pickFiles('second.pdf');
    await land();
    rec('V-fail', JSON.stringify(staged()) === '["big.pdf","second.pdf"]' && kind() === 'error'
        && status() === '"big.pdf": The file is too large (max 5 MB). Save again to retry, or take it out.', JSON.stringify(staged()) + ' ' + status());
    J.failFile = null;
    await saveIf();
    rec('V-fail-next', !ta() && setNames().join() === 'big.pdf x,second.pdf x', setNames().join());
  };
  // Save pressed again (Ctrl+Enter) while one is on its way
  S.again = async function () {
    await edit(K3);
    setVal(ta(), 'One');
    await press(['edit']);
    var n0 = J.posts.length;
    await again();
    rec('V-again-none', status() === '' && J.posts.length === n0, 'nothing new: nothing more is said or sent: ' + status());
    setVal(ta(), 'One\nTwo'); await pickFiles('new.pdf');
    var w = status(); await again();
    rec('V-again-word', w === 'A file added now is not in the save on its way: it goes with the next Save.' && status() === w && J.posts.length === n0, status());
    setVal(ta(), 'One\nTwo\nThr');   // and goes on typing
    await land(); await sleep(300);
    rec('V-again', J.posts.length === n0, 'nothing more goes by itself: ' + sent(n0));
    rec('V-again-rest', boxText() === 'One\nTwo\nThr' && JSON.stringify(staged()) === '["new.pdf"]' && above() === 'One' && status() === 'The note is saved. What you added since is not: Save again.', said());
    n0 = J.posts.length;
    await saveIf();
    rec('V-again-done', !ta() && sent(n0) === JSON.stringify([['edit', '902', 'One\nTwo\nThr', 'One'], ['add', '902', 'new.pdf']]), sent(n0));
  };
  S.againclose = async function () {   // Save pressed again over a newer text: the box stays open on it
    await edit(K3); setVal(ta(), 'Four'); await press(['edit']);
    setVal(ta(), 'Four\nFive'); await again();
    await land(); await sleep(300);
    rec('V-again-close', boxText() === 'Four\nFive' && above() === 'Four' && rootText(K3) === 'Four' && status() === 'The note is saved. What you added since is not: Save again.', JSON.stringify(rootText(K3)) + ' ' + said());
  };
  // three saves, one after the other: the first one's file is refused, the third sends it again
  S.rounds = async function () {
    await edit(K3);
    await pickFiles('big.pdf'); J.failFile = 'big.pdf';
    var n0 = J.posts.length;
    await press(['add']);
    setVal(ta(), 'One'); await again();
    await land(['edit']);   // the file is refused, the text on its way
    J.failFile = null;
    await again();
    await land(); await sleep(400);
    rec('V-rounds', sent(n0) === JSON.stringify([['add', '902', 'big.pdf'], ['edit', '902', 'One', BASE3], ['add', '902', 'big.pdf']]) && !ta() && setNames().join() === 'big.pdf x', sent(n0) + ' ' + setNames() + ' ' + said());
  };
  // a file refused, a text typed meanwhile, the card closed and the row opened again: both come back, once
  S.badshut = async function () {
    await edit(K3);
    await pickFiles('big.pdf'); J.failFile = 'big.pdf'; await press(['add']);
    setVal(ta(), 'One'); await again();
    await land();
    J.failFile = null; await shut(); await edit(K3); await shut(); await openCard(K3);
    rec('V-rounds-shut', JSON.stringify(staged()) === '["big.pdf"]' && boxText() === 'One' && rootText(K3) === BASE3, said() + ' ' + toasts());
    await saveIf();
    rec('V-rounds-once', !ta() && rootText(K3) === 'One' && setNames().join() === 'big.pdf x', setNames() + ' ' + said());
  };
  // a file no note can carry, picked while a save is on its way: its word outlives the box
  S.refpick = async function () {
    await edit(K3);
    setVal(ta(), 'One'); await press(['edit']);
    await pickFiles('tool.exe');
    var w = status();
    await land();
    rec('V-refused', w.indexOf('"tool.exe" is not a type a note can carry. Accepted: ') === 0 && !ta() && word() === w && wordKind() === 'error', JSON.stringify(w) + ' then ' + JSON.stringify(word()) + ' as ' + wordKind());
  };
  // only a file picked, then the card closed: it comes back beside the note as it is then
  S.filesdraft = async function () {
    await edit(K3);
    await pickFiles('a.pdf'); await shut();
    J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; } });
    await openCard(K3); await until(function () { return above() === 'pat changed it'; }, 2000);
    await shut(); await edit(K3);
    rec('V-files-draft', boxText() === 'pat changed it' && JSON.stringify(staged()) === '["a.pdf"]', said());
    var n0 = J.posts.length;
    await saveIf();
    rec('V-files-draft-save', !ta() && sent(n0) === '[["add","902","a.pdf"]]' && rootText(K3) === 'pat changed it', sent(n0) + ' ' + status());
  };
  // a file taken out (x) while it waits for its turn
  S.waitout = async function () {
    await edit(K3);
    await pickFiles('a.pdf', 'b.pdf');
    var n0 = J.posts.length;
    await press(['add']); await unpick(1);
    await land();
    rec('V-out', sent(n0) === '[["add","902","a.pdf"]]' && !ta() && setNames().join() === 'a.pdf x', 'it is not sent: ' + sent(n0) + ' ' + setNames());
    await edit(K3);
    await pickFiles('c.pdf', 'd.pdf'); n0 = J.posts.length;
    await press(['add']); await unpick(1); await shut();
    J.release(); await sleep(500);
    rec('V-out-closed', sent(n0) === '[["add","902","c.pdf"]]', '...nor with the card closed since: ' + sent(n0));
  };
  S.heldclose = async function () {
    await edit(K3);
    setVal(ta(), 'One'); await press(['edit']);
    setVal(ta(), 'One\nTwo'); await shut();
    J.release(); await sleep(500);
    await openCard(K3);
    rec('V-closed-draft', boxText() === 'One\nTwo' && above() === 'One', 'typed on, then closed: a draft over the text that is in: ' + said());
    var n0 = J.posts.length;
    await saveIf();
    rec('V-closed-next', !ta() && sent(n0) === JSON.stringify([['edit', '902', 'One\nTwo', 'One']]) && rootText(K3) === 'One\nTwo', sent(n0) + ' ' + status());
  };
  S.againshut = async function () {   // Save pressed again, then the card closed: the newer text is the row's draft
    await edit(K3);
    setVal(ta(), 'Three'); await press(['edit']);
    setVal(ta(), 'Three\nFour'); await again();
    await shut();
    J.release(); await sleep(700);
    await openCard(K3);
    rec('V-again-closed', boxText() === 'Three\nFour' && above() === 'Three' && rootText(K3) === 'Three' && toasts().indexOf('NOT SAVED') < 0, JSON.stringify(rootText(K3)) + ' ' + said() + ' ' + toasts());
  };
  // ---- the note a box saves to (notes-4) ---------------------------------------------------------------------------
  S.stuck = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    setVal(ta(), 'Address: 12 Elm St'); await pickFiles('a.pdf', 'b.pdf'); J.failFile = 'b.pdf';
    await save(); await sleep(300);
    rec('Q-refused', JSON.stringify(staged()) === '["b.pdf"]' && setNames().join() === 'a.pdf x' && above() === 'Address: 12 Elm St', 'the text and a.pdf are in, b.pdf is not: ' + said() + ' ' + setNames());
    await unpick(0);
    setVal(ta(), 'Address: 12 Elm St\nphone: 555-0100');
    var id = rootOf(ek).ID, n0 = J.posts.length;
    await save();
    rec('Q-id', sent(n0) === JSON.stringify([['edit', id, 'Address: 12 Elm St\nphone: 555-0100', 'Address: 12 Elm St']]) && !ta() && rootText(ek) === 'Address: 12 Elm St\nphone: 555-0100', 'the changed text goes to the row\'s note: ' + sent(n0) + ' ' + status());
  };
  // one refused file is enough, and a draft kept from there; a blank line typed above the text
  S.stuckdraft = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    ta().innerHTML = '<br><br>Address: 12 Elm St'; await pickFiles('b.pdf'); J.failFile = 'b.pdf';
    await save(); await sleep(300);
    var id = rootOf(ek).ID;
    rec('Q-above', above() === 'Address: 12 Elm St' && JSON.stringify(staged()) === '["b.pdf"]', 'above the box, the text that is in: ' + JSON.stringify(above() || (box().querySelector('.pnb-sharednote-empty') || {}).textContent));
    setVal(ta(), 'Address: 12 Elm St\nphone: 555-0100');
    await shut(); await openCard(ek);
    rec('Q-draft', boxText() === 'Address: 12 Elm St\nphone: 555-0100' && JSON.stringify(staged()) === '["b.pdf"]', 'the draft: ' + said());
    J.failFile = null; var n0 = J.posts.length;
    await saveIf();
    rec('Q-draft-id', sent(n0) === JSON.stringify([['edit', id, 'Address: 12 Elm St\nphone: 555-0100', 'Address: 12 Elm St'], ['add', id, 'b.pdf']]) && !ta(),
        'saved to the row\'s note, from the text as the server keeps it: ' + sent(n0) + ' ' + status());
  };
  // a note first saved here, typed on meanwhile: the add answers no id
  S.firstid = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    setVal(ta(), 'One'); await press(['add']);
    setVal(ta(), 'One\nTwo'); await land();
    var n0 = J.posts.length;
    await saveIf();
    rec('Q-first', sent(n0) === JSON.stringify([['edit', rootOf(ek).ID, 'One\nTwo', 'One']]) && !ta() && rootText(ek) === 'One\nTwo', sent(n0) + ' ' + status());
  };
  S.cleared = async function () {
    var ek = emptyRowKey();
    await openCard(ek); setVal(ta(), 'Old text'); await save(); await sleep(200);
    var old = rootOf(ek).ID;
    await edit(ek); setVal(ta(), ''); await pickFiles('form.pdf');
    var n0 = J.posts.length;
    await save(); await sleep(300);
    var ps = J.posts.slice(n0), now = rootOf(ek);
    rec('Q-cleared', sent(n0) === JSON.stringify([['edit', old, '', 'Old text'], ['add', '', 'form.pdf']]) && !!ps[1].row_snapshot && !ta() && !!now && now.ATTACH_NAME === 'form.pdf' && word() === '',
        'the text cleared and a file: the file is the row\'s note: ' + sent(n0) + ' ' + status() + word());
    if (ta()) return;
    await edit(ek); setVal(ta(), 'New text'); n0 = J.posts.length; await save();
    rec('Q-cleared-next', sent(n0) === JSON.stringify([['edit', now.ID, 'New text', '']]) && rootText(ek) === 'New text', sent(n0) + ' ' + status());
  };
  S.deleted = async function () {
    var ek = emptyRowKey();
    await openCard(ek); setVal(ta(), 'Old text'); await save(); await sleep(200);
    var old = rootOf(ek).ID;
    await edit(ek); await pickFiles('c.pdf');
    gone(ek);
    var n0 = J.posts.length;
    await save(); await sleep(300);
    var ps = J.posts.slice(n0);
    rec('Q-gone', sent(n0) === JSON.stringify([['add', old, 'c.pdf']]) && JSON.stringify(staged()) === '["c.pdf"]' && status() === '"c.pdf": not saved, as the row\'s note was deleted meanwhile. Save again to retry, or take it out.', 'the note deleted meanwhile: ' + sent(n0) + ' ' + said());
    n0 = J.posts.length; await saveIf(); await sleep(300); ps = J.posts.slice(n0);
    rec('Q-gone-next', ps.length === 2 && ps[0].action === 'add' && !ps[0].parent_id && ps[0].note_text === 'Old text' && !!ps[0].row_snapshot && !ta() && rootText(ek) === 'Old text' && setNames().join() === 'c.pdf x', 'the next Save writes the row\'s note: ' + sent(n0) + ' ' + status());
  };
  // ...deleted between two of its files (the first one, and the text, went with the note): the text and the second one are still in the box
  S.gonebetween = async function () {
    await edit(K3); setVal(ta(), 'My text'); await pickFiles('d.pdf', 'e.pdf');
    await press(['edit']); await land(['add']);   // the text and the first file are in
    gone(K3);
    await land(); await sleep(300);
    rec('Q-gone-text', boxText() === 'My text' && JSON.stringify(staged()) === '["e.pdf"]' && kind() === 'error' && !(J.notes[K3] || []).length
        && status() === 'Your text was saved, but the note was deleted since. "e.pdf": not saved, as the row\'s note was deleted meanwhile. Save again to retry, or take it out.', said() + ' ' + (J.notes[K3] || []).map(function (n) { return n.ATTACH_NAME; }));
    await saveIf(); await sleep(300);
    rec('Q-gone-again', !ta() && rootText(K3) === 'My text' && setNames().join() === 'e.pdf x', JSON.stringify(rootText(K3)) + ' ' + setNames() + ' ' + status());
  };
  // ...and a note first saved here, its id asked for in vain
  S.gonelookup = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    setVal(ta(), 'Mine'); await pickFiles('f.pdf');
    await press(['add']); gone(ek); J.downOne = true;
    await land(); J.downOne = false; await sleep(300);
    rec('Q-gone-lookup', boxText() === 'Mine' && !staged().length && !!rootOf(ek) && rootOf(ek).ATTACH_NAME === 'f.pdf' && kind() === 'warn', 'the file is the row\'s note, the text is kept: ' + said());
  };
  // the look-up of the note's id answered with an error (a 200, as the server's are): that does not say the note was deleted
  S.lookuperr = async function () {
    var ek = emptyRowKey();
    await openCard(ek);
    setVal(ta(), 'One'); await press(['add']);
    setVal(ta(), 'One\nTwo'); await land();
    J.badOne = true; await saveIf(); J.badOne = false;
    rec('Q-lookerr', boxText() === 'One\nTwo' && kind() === 'error' && status() === 'The row\'s note could not be read, so nothing was saved. Save again in a moment.', said());
    var n0 = J.posts.length;
    await saveIf();
    rec('Q-lookerr-next', sent(n0) === JSON.stringify([['edit', rootOf(ek).ID, 'One\nTwo', 'One']]) && !ta() && rootText(ek) === 'One\nTwo', sent(n0) + ' ' + status());
  };
  // ---- a save refused after its card closed (notes-5) -----------------------------------------------------------------
  S.lost = async function () {
    await edit(K3);
    setVal(ta(), 'mine');
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_BY = 'pat'; n.CREATED_AT = '2026-11-01 11:58:00'; } }); };
    await press(['edit']); await shut();
    J.release(); await sleep(400);
    rec('P-409', toasts().indexOf('NOT SAVED: Someone changed this row\'s note since you opened it. Your text is kept: open the row\'s note to save again.') >= 0, toasts());
    await openCard(K3); await until(function () { return above() === 'pat changed it'; }, 2000);
    rec('P-409-draft', boxText() === 'mine' && above() === 'pat changed it', 'theirs above, mine in the box: ' + said());
    await saveIf();
    rec('P-409-asks', rootText(K3) === 'pat changed it' && boxText() === 'mine' && /^Changed by Pat Doe /.test(status()), 'theirs is not replaced unasked: ' + JSON.stringify(rootText(K3)) + ' ' + status());
    await saveIf();
    rec('P-409-again', rootText(K3) === 'mine' && !ta(), JSON.stringify(rootText(K3)));
  };
  S.lostgone = async function () {
    var ek = emptyRowKey();
    await openCard(ek); setVal(ta(), 'Old text'); await save(); await sleep(200);
    await edit(ek); setVal(ta(), 'My long new text'); await pickFiles('p.pdf');
    J.sneak = function () { gone(ek); };
    await press(['edit']); await shut();
    J.release(); await sleep(400);
    rec('P-404', toasts().indexOf('NOT SAVED: This note was deleted meanwhile. Your text and the file are kept: open the row\'s note to save again.') >= 0, toasts());
    await openCard(ek); await sleep(300);
    rec('P-404-draft', boxText() === 'My long new text' && JSON.stringify(staged()) === '["p.pdf"]', said());
    await saveIf();
    rec('P-404-again', !ta() && rootText(ek) === 'My long new text' && setNames().join() === 'p.pdf x', 'the next Save writes the row\'s note: ' + JSON.stringify(rootText(ek)) + ' ' + setNames() + ' ' + status());
  };
  // a save that fails, typed on before the card closed: the newer text is the draft
  S.newer = async function () {
    await edit(K3);
    setVal(ta(), 'A'); J.down = true; await press(['edit']); setVal(ta(), 'A\nB'); await shut();
    J.down = false; J.release(); await sleep(400);
    await openCard(K3);
    rec('P-newer', boxText() === 'A\nB' && toasts().indexOf('NOT SAVED: Could not save the note. Please try again. Your text is kept: open the row\'s note to save again.') >= 0, said() + ' ' + toasts());
  };
  // the row opened again while a save that fails is on its way, and other text left there: both come back
  S.twodrafts = async function () {
    await edit(K3); setVal(ta(), 'first'); J.down = true; await press(['edit']); await shut();
    await edit(K3); setVal(ta(), 'second'); await shut();
    J.down = false; J.release(); await sleep(400);
    await openCard(K3);
    rec('P-both', boxText() === 'first\nsecond', said());
  };
  // both saves lost, the second one's card closed over a file picked since: all of it is kept
  S.twolost = async function () {
    await edit(K3); setVal(ta(), 'first'); J.down = true; await press(['edit']); await shut();
    await edit(K3); setVal(ta(), 'second'); J.release(); await sleep(400);
    await press(['edit']); await pickFiles('n.pdf'); await shut();
    J.down = false; J.release(); await sleep(400);
    var w = toasts();
    await openCard(K3);
    rec('P-twice', boxText() === 'first\nsecond' && JSON.stringify(staged()) === '["n.pdf"]' && w.indexOf('Your text is back in the row\'s note, which is open: Save again.') >= 0 && w.indexOf('Your text is kept: open the row\'s note to save again.') >= 0, said() + ' ' + w);
    await saveIf();
    rec('P-twice-next', rootText(K3) === 'first\nsecond' && !ta() && setNames().join() === 'n.pdf x', JSON.stringify(rootText(K3)) + ' ' + setNames() + ' ' + said());
  };
  // the first save lost (its text back in the open box), the second one in with it, its card closed over a file picked since: the file is what is left
  S.laterin = async function () {
    await edit(K3); setVal(ta(), 'first'); J.down = true; await press(['edit']); await shut();
    await edit(K3); setVal(ta(), 'second'); J.release(); await sleep(400); J.down = false;
    await press(['edit']); await pickFiles('n.pdf'); await shut();
    J.release(); await sleep(400);
    await openCard(K3);
    rec('P-older', boxText() === 'first\nsecond' && above() === 'firstsecond' && JSON.stringify(staged()) === '["n.pdf"]', said());
    await saveIf();
    rec('P-older-next', rootText(K3) === 'first\nsecond' && !ta() && setNames().join() === 'n.pdf x', JSON.stringify(rootText(K3)) + ' ' + setNames() + ' ' + said());
  };
  // ...and with a file of the second save refused
  S.laterbad = async function () {
    await edit(K3); setVal(ta(), 'first'); J.down = true; await press(['edit']); await shut();
    await edit(K3); setVal(ta(), 'second'); J.release(); await sleep(400); J.down = false;
    await pickFiles('big.pdf'); J.failFile = 'big.pdf'; await press(['add']); await pickFiles('n.pdf'); await shut();
    J.release(); await sleep(400); J.failFile = null;
    await openCard(K3);
    rec('P-older-file', boxText() === 'first\nsecond' && above() === 'firstsecond' && JSON.stringify(staged()) === '["big.pdf","n.pdf"]', said());
    await saveIf();
    rec('P-older-file-next', rootText(K3) === 'first\nsecond' && !ta() && setNames().join() === 'big.pdf x,n.pdf x', JSON.stringify(rootText(K3)) + ' ' + setNames() + ' ' + said());
  };
  // a file taken out before the card closed does not come back with the text of a save that fails
  S.outback = async function () {
    await edit(K3); setVal(ta(), 'third'); await pickFiles('a.pdf', 'b.pdf'); J.down = true;
    await press(['edit']); await unpick(0); await shut();
    J.down = false; J.release(); await sleep(400);
    await openCard(K3);
    rec('P-out', boxText() === 'third' && JSON.stringify(staged()) === '["b.pdf"]', said());
  };
  // Save pressed twice, the card closed: the newer text is the draft, and theirs, written meanwhile, is not replaced unasked
  S.nextlost = async function () {
    await edit(K3);
    setVal(ta(), 'One'); await press(['edit']);
    setVal(ta(), 'One\nTwo'); await pickFiles('n.pdf'); await again(); await shut();
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_BY = 'pat'; } }); };
    J.release(); await sleep(700);
    rec('P-next', toasts().indexOf('NOT SAVED') < 0 && rootText(K3) === 'One', JSON.stringify(rootText(K3)) + ' ' + toasts());
    await openCard(K3); await sleep(200);
    rec('P-next-draft', boxText() === 'One\nTwo' && above() === 'One' && JSON.stringify(staged()) === '["n.pdf"]', said());
    await saveIf();
    rec('P-next-asks', rootText(K3) === 'pat changed it' && boxText() === 'One\nTwo' && /^Changed by Pat Doe /.test(status()), JSON.stringify(rootText(K3)) + ' ' + said());
  };
  // the row opened again with a save on its way, and another text put in the box there: it is kept, over the note as saved
  S.reopened = async function () {
    await edit(K3);
    setVal(ta(), 'One'); await press(['edit']);
    var n0 = J.posts.length;
    setVal(ta(), 'One\nTwo'); await again(); await shut();
    await edit(K3); setVal(ta(), 'Other'); await pickFiles('o.pdf');
    J.release(); await sleep(800);
    rec('V-reopened', J.posts.length === n0 && rootText(K3) === 'One' && boxText() === 'Other' && above() === 'One' && JSON.stringify(staged()) === '["o.pdf"]', sent(n0) + ' ' + said());
    await saveIf();
    rec('V-reopened-next', rootText(K3) === 'Other' && !ta() && setNames().join() === 'o.pdf x', JSON.stringify(rootText(K3)) + ' ' + setNames() + ' ' + status());
  };
  // ---- the report saved as a copy (journalSwitchReport), its notes its own ------------------------------------------------
  async function toCopy() { J.copy = { id: 'jrcopy', notes: {}, counts: {} }; window.Penumbra.journalSwitchReport('jrcopy'); await sleep(300); }
  function inCopy() { return ((J.copy && J.copy.notes[K3]) || []).map(function (n) { return n.ATTACH_NAME || n.NOTE_TEXT; }).join(); }
  function to(n0) { return J.posts.slice(n0).map(function (x) { return x.report_id === 'jrcopy' ? 'copy' : (x.report_id ? 'report' : 'by id'); }).join(); }   // where each went
  function where(n0) { return to(n0) + ' ' + sent(n0) + ' | the copy: ' + JSON.stringify(inCopy()) + ' the report: ' + JSON.stringify(rootText(K3)) + ' | ' + said(); }
  S.copied = async function () {   // a save on its way, then refused
    await edit(K3);
    setVal(ta(), 'Mine'); await pickFiles('a.pdf');
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_BY = 'pat'; } }); };
    await press(['edit']); await toCopy();
    J.release(); await sleep(400);
    var w = toasts(), n0 = J.posts.length;
    await openCard(K3);
    rec('Y-refused', w.indexOf('NOT SAVED: Someone changed this row\'s note since you opened it. Your text and the file are kept: open the row\'s note to save again.') >= 0
        && boxText() === 'Mine' && above() === null && JSON.stringify(staged()) === '["a.pdf"]', said() + ' ' + w);
    await saveIf(); await saveIf();
    rec('Y-refused-next', to(n0) === 'copy,copy' && inCopy() === 'Mine,a.pdf' && rootText(K3) === 'pat changed it' && !ta(), where(n0));
  };
  S.copytyped = async function () {   // typed, not saved
    await edit(K3);
    setVal(ta(), BASE3 + '\ncall Tuesday'); await pickFiles('b.pdf');
    await toCopy(); await openCard(K3);
    rec('Y-typed', boxText() === BASE3 + '\ncall Tuesday' && above() === null && JSON.stringify(staged()) === '["b.pdf"]', said());
    var n0 = J.posts.length;
    await saveIf();
    rec('Y-typed-next', to(n0) === 'copy,copy' && inCopy() === BASE3 + '\ncall Tuesday,b.pdf' && rootText(K3) === BASE3 && !ta(), where(n0));
  };
  S.copykept = async function () {   // (2026-12-23, ntsweep) typed, and its card closed before the report was copied: the text comes along
    await edit(K3);
    setVal(ta(), BASE3 + '\ncall Friday'); await pickFiles('k.pdf'); await shut();
    await toCopy(); await openCard(K3); if (!ta()) await edit(K3);
    rec('Y-kept', boxText() === BASE3 + '\ncall Friday' && above() === null && JSON.stringify(staged()) === '["k.pdf"]', said());
    var n0 = J.posts.length;
    await saveIf();
    rec('Y-kept-next', to(n0) === 'copy,copy' && inCopy() === BASE3 + '\ncall Friday,k.pdf' && rootText(K3) === BASE3 && !ta(), where(n0));
  };
  S.copylands = async function () {   // a save on its way lands in the report it was pressed in, all of it; what was typed since is the copy's
    await edit(K3);
    setVal(ta(), 'One'); await pickFiles('c.pdf');
    var n0 = J.posts.length;
    await press(['edit']); setVal(ta(), 'One\nTwo'); await toCopy();
    J.release(); await sleep(500);
    rec('Y-lands', to(n0) === 'by id,report' && rootText(K3) === 'One' && J.notes[K3].some(function (n) { return n.ATTACH_NAME === 'c.pdf' && n.PARENT_ID === '902'; }) && inCopy() === '', where(n0));
    n0 = J.posts.length;
    await openCard(K3);
    rec('Y-since', boxText() === 'One\nTwo' && above() === null && !staged().length, said());
    await saveIf();
    rec('Y-since-next', to(n0) === 'copy' && inCopy() === 'One\nTwo' && rootText(K3) === 'One' && !ta(), where(n0));
  };
  S.copycard = async function () {   // a box in a card of the card view stays open over it
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:400px;top:10px;width:500px;background:#fff;z-index:99999'; document.body.appendChild(host);
    host.innerHTML = window.Penumbra.journalInlineNotes.html(K3, 'Notes');
    function hta() { return host.querySelector('.pnb-sharednote-input'); }
    function hsave() { clickEl(host.querySelector('.pnb-sharednote-save')); }
    clickEl(host.querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    setVal(hta(), 'One'); J.hold = ['edit']; hsave(); await until(function () { return J.held.length > 0; }, 3000);
    await toCopy();
    setVal(hta(), 'One\nTwo'); key(hta(), 'Enter', { ctrlKey: true }); await sleep(30);
    var n0 = J.posts.length, hst = host.querySelector('.pnb-sharednote-status').textContent;
    rec('Y-card-word', hst === '' && host.querySelector('.pnb-sharednote-save').disabled, 'Save is greyed meanwhile: ' + JSON.stringify(hst));
    J.release(); await sleep(600);
    rec('Y-card-rest', J.posts.length === n0 && rootText(K3) === 'One' && val(hta()) === 'One\nTwo', JSON.stringify(val(hta())) + ' ' + where(n0));
    if (hta()) { hsave(); await sleep(600); }
    rec('Y-card', to(n0) === 'copy' && inCopy() === 'One\nTwo' && rootText(K3) === 'One' && !hta(), where(n0));
  };
  S.sameid = async function () {   // the same report under its other id (opened by its number, then saved): its note is still its note
    await edit(K3); setVal(ta(), 'Mine');
    window.Penumbra.journalSwitchReport('7'); await sleep(300);
    await openCard(K3);
    var n0 = J.posts.length;
    await saveIf();
    rec('Y-sameid', sent(n0) === JSON.stringify([['edit', '902', 'Mine', BASE3]]) && rootText(K3) === 'Mine' && !ta(), sent(n0) + ' ' + said());
  };
  // ---- (2026-12-24, ntsweep) what comes back of a save that failed belongs to the report it was written in ------------------------------------
  S.copyjoin = async function () {   // two texts of the first report's note, one of them on its way while the page became the copy
    await edit(K3); setVal(ta(), 'first'); J.down = true; await press(['edit']); await shut();
    await edit(K3); setVal(ta(), 'second'); await shut();
    await toCopy(); J.down = false; J.release(); await sleep(400);
    var n0 = J.posts.length;
    await openCard(K3);
    rec('Y-join', boxText() === 'first\nsecond', said());
    await saveIf();
    rec('Y-join-next', to(n0) === 'copy' && inCopy() === 'first\nsecond' && rootText(K3) === BASE3 && !ta(), where(n0));
  };
  S.copyopen = async function () {   // the row's box is open in the copy when it fails
    await edit(K3); setVal(ta(), 'mine'); J.down = true; await press(['edit']);
    await toCopy(); await openCard(K3); var b = boxText();
    J.down = false; J.release(); await sleep(400);
    rec('Y-open', b === '' && boxText() === 'mine' && status() === 'What was not saved is back in this box: Save again.', JSON.stringify(b) + ' then ' + said());
    var n0 = J.posts.length;
    await saveIf();
    rec('Y-open-next', to(n0) === 'copy' && inCopy() === 'mine' && rootText(K3) === BASE3 && !ta(), where(n0));
  };
  S.idlands = async function () {   // the same report under its other id, a save on its way: what was typed since starts from the text that landed
    await edit(K3); setVal(ta(), 'One'); await press(['edit']); setVal(ta(), 'One\nTwo');
    window.Penumbra.journalSwitchReport('7'); await sleep(300);
    J.release(); await sleep(500);
    var n0 = J.posts.length;
    await openCard(K3); if (!ta()) await edit(K3);
    rec('Y-idlands', boxText() === 'One\nTwo' && above() === 'One', said());
    await saveIf();
    rec('Y-idlands-next', sent(n0) === JSON.stringify([['edit', '902', 'One\nTwo', 'One']]) && rootText(K3) === 'One\nTwo' && !ta(), sent(n0) + ' ' + said());
  };
  S.blankabove = async function () {   // the server keeps a text without the blank line above it: the next Save starts from what it kept
    await edit(K3); setVal(ta(), '\nOne'); var n0 = J.posts.length;
    await press(['edit']); setVal(ta(), '\nOne\nTwo'); await land(); await sleep(300);
    rec('V-blank', rootText(K3) === 'One' && ta() && status() === 'The note is saved. What you added since is not: Save again.', JSON.stringify(rootText(K3)) + ' ' + said());
    await saveIf();
    rec('V-blank-next', sent(n0 + 1) === JSON.stringify([['edit', '902', 'One\nTwo', 'One']]) && rootText(K3) === 'One\nTwo' && !ta(), sent(n0) + ' ' + said());
  };
  S.mailword = async function () {   // a mention of somebody who cannot open the report
    await edit(K3); setVal(ta(), 'ask @sam'); J.mr = [{ user: 'sam', name: 'Sam', authorized: false, emailed: false }];
    await saveIf(); await sleep(200);
    rec('M-noaccess', !ta() && word() === '1 of the mentioned people is not on the access list, so was not emailed and cannot open the report.', JSON.stringify(word()));
    await edit(K3); setVal(ta(), 'ask @sam and @kit'); J.mr = [{ user: 'sam', name: 'Sam', authorized: false, emailed: false }, { user: 'kit', name: 'Kit', authorized: false, emailed: false }];
    await saveIf(); await sleep(200);
    rec('M-noaccess-two', !ta() && word() === '2 of the mentioned people are not on the access list, so were not emailed and cannot open the report.', JSON.stringify(word()));
    J.mr = null;
  };
  S.panelreads = async function () {   // the Journal panel open beside it reads the notes again after a save
    var lb = document.getElementById('journalLightbox'), P = window.PenumbraJournal, n = 0, made = !lb, was = lb ? lb.style.display : '';
    if (made) { lb = document.createElement('div'); lb.id = 'journalLightbox'; lb.textContent = 'Journal'; document.body.appendChild(lb); }
    window.PenumbraJournal = $.extend({}, P, { reload: function () { n++; } });
    lb.style.display = 'none'; await edit(K3); setVal(ta(), 'One'); await saveIf(); await sleep(300); var shut0 = n;
    lb.style.display = 'block'; await edit(K3); setVal(ta(), 'One\nTwo'); await saveIf(); await sleep(300);
    rec('S-panel', shut0 === 0 && n === 1 && rootText(K3) === 'One\nTwo', 'closed: read ' + shut0 + ' times; open: ' + (n - shut0));
    window.PenumbraJournal = P; if (made) lb.remove(); else lb.style.display = was;
  };
  // the card details window closed over the box (penumbra_cards.js closeDetails: the box folds, then the window hides)
  S.hidden = async function () {
    var I = window.Penumbra.journalInlineNotes, dl = document.createElement('div');
    dl.style.cssText = 'position:fixed;left:400px;top:10px;width:500px;background:#fff;z-index:99999'; document.body.appendChild(dl);
    function dta() { return dl.querySelector('.pnb-sharednote-input'); }
    function det(t) {   // the window open on the row's card, its note being edited
      dl.innerHTML = '<div class="pnb-cdet-notes">' + I.html(K3, 'Notes') + '</div>'; dl.style.display = '';
      clickEl(dl.querySelector('.pnb-sharednote-editbtn')); setVal(dta(), t);
    }
    function hide() { [].slice.call(dl.querySelectorAll('.journal-rownote-inline.is-composing')).forEach(function (p) { I.close(p, false); }); dl.style.display = 'none'; }
    async function send() { J.hold = ['edit']; clickEl(dl.querySelector('.pnb-sharednote-save')); await until(function () { return J.held.length > 0; }, 3000); await sleep(40); }
    async function cancel() { if (ta()) clickEl(box().querySelector('.pnb-sharednote-cancel')); await shut(); }
    det('mine');
    J.sneak = function () { J.notes[K3].forEach(function (n) { if (n.ID === '902') { n.NOTE_TEXT = 'pat changed it'; n.AUTHOR_NAME = 'Pat Doe'; n.CREATED_BY = 'pat'; n.CREATED_AT = '2026-11-01 11:58:00'; } }); };
    await send(); hide();
    J.release(); await sleep(400);
    rec('W-409', toasts().indexOf('NOT SAVED: Someone changed this row\'s note since you opened it. Your text is kept: open the row\'s note to save again.') >= 0, 'refused with the window closed: ' + toasts());
    await openCard(K3); await until(function () { return above() === 'pat changed it'; }, 2000);
    await saveIf();
    rec('W-409-asks', rootText(K3) === 'pat changed it' && boxText() === 'mine' && /^Changed by Pat Doe /.test(status()), 'mine is back in the table\'s card, and theirs is not replaced unasked: ' + JSON.stringify(rootText(K3)) + ' ' + said());
    await cancel();
    det('One'); await send(); setVal(dta(), 'One\nTwo'); hide();
    J.release(); await sleep(400);
    await openCard(K3);
    rec('W-rest', boxText() === 'One\nTwo' && above() === 'One', 'typed on, then the window closed: ' + said());
    await cancel();
    det('half a sentence'); hide();   // nothing sent
    await openCard(K3);
    rec('W-along', boxText() === 'half a sentence', 'the window closed with a text in it: it comes along to the table\'s card: ' + said());
  };
  // ---- the x on an older file whose note has replies (notes-6) ----------------------------------------------------------
  S.thread = async function () {
    window.__alerts = [];
    await openCard(K7);
    function delOf(name) { var fs = box().querySelectorAll('.pnb-sharednote-file'); for (var i = 0; i < fs.length; i++) if (fs[i].querySelector('.journal-attach-name').textContent.trim() === name) return fs[i].querySelector('.pnb-sharednote-filedel'); return null; }
    async function x(name) { var b = delOf(name), c0 = window.__confirms.length; if (!b) return '(no ' + name + ')'; clickEl(b); await sleep(400); return window.__confirms[c0] || ''; }
    rec('Z-shown', setNames().join() === 'scan.pdf x,later.pdf x' && above() === 'Shared text', setNames().join());
    J.notes[K7].splice(3, 0, { ID: '953', REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K7, NOTE_TEXT: 'Wait.', CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', CREATED_AT: '2026-10-02 11:00:00', PARENT_ID: '950' });   // since the page read it
    var q = await x('scan.pdf');
    rec('Z-ask', q.indexOf('The note with "scan.pdf" has 2 replies, whose text this card does not show (the Journal panel does).\n\nDelete this note and its 2 replies (all written by other people)? The whole thread is deleted. A copy of each note\'s text is kept in the audit log.') === 0, q);
    rec('Z-ids', lastPost().action === 'delete' && lastPost().note_id === '950' && JSON.stringify(lastPost().reply_ids) === '["951","952"]', JSON.stringify(lastPost()));
    rec('Z-new', J.notes[K7].length === 6 && window.__alerts.length === 1 && /^Someone replied to this note since you opened it, so nothing was deleted\./.test(window.__alerts[0]) && !delOf('scan.pdf').disabled, J.notes[K7].length + ' notes left; ' + window.__alerts.join(' | '));
    q = await x('scan.pdf');
    rec('Z-again', q.indexOf(' its 3 replies ') > 0 && J.notes[K7].map(function (n) { return n.ID; }).join() === '960,961' && setNames().join() === 'later.pdf x', q + ' ' + setNames());
    q = await x('later.pdf');
    rec('Z-plain', q.indexOf('Remove "later.pdf" from this row?') === 0 && !J.notes[K7].some(function (n) { return n.ID === '961'; }), 'a file with no replies: asked as before: ' + q);
  };
  // ---- clearing ------------------------------------------------------------------------------------
  S.clear = async function () {
    await openCard(K3);
    clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    setVal(ta(), '  \n ');
    await save();
    var p = lastPost();
    rec('R-post', !!p && p.action === 'edit' && p.note_text === '' && p.base_text === BASE3, 'an empty box saves as a clear: ' + JSON.stringify(p));
    await until(function () { return preview(K3) === 'First look done.'; }, 2000);
    rec('R-after', preview(K3) === 'First look done.', 'the row\'s next note (an older root) is its note now: ' + JSON.stringify(preview(K3)));
  };
  // ---- copies, downloads, search --------------------------------------------------------------------
  S.export = async function () {
    rec('X-text', window.Penumbra.journalRowNotesText(K3) === BASE3, JSON.stringify(window.Penumbra.journalRowNotesText(K3)));
    var csv = JR.getExportData('csv').content;
    rec('X-csv', csv.indexOf('"Follow up\nnext week."') >= 0 && csv.indexOf('Lee Roe:') < 0, 'the CSV cell is the note itself (no date / author)');
    var par = null;
    try { par = await (await fetch('parity.json', { cache: 'no-store' })).json(); } catch (e) { }
    var mine = par ? window.Penumbra.journalNotesFlatten(par.notes) : null;
    rec('X-parity', !!par && typeof par.text === 'string' && par.text.length > 20 && mine === par.text, par ? JSON.stringify(mine) + ' vs ' + JSON.stringify(par.text) : 'no parity.json');
    var st = window.Penumbra.journalRowNotesSearchText;
    var row = null; for (var i = 0; i < window.__rowsFixture.length; i++) if (window.__keyOf(window.__rowsFixture[i]) === K3) row = window.__rowsFixture[i];
    var stx = st ? st(new Map(Object.entries(row))) : null;   // a row as the table keeps it (a Map)
    rec('X-search', stx === BASE3, 'the search reads the note\'s text: ' + JSON.stringify(stx));
  };
  // ---- the type in View Options -----------------------------------------------------------------------
  S.setup = async function () {
    var sh = document.getElementById('journalNotesModeShared'), di = document.getElementById('journalNotesModeDiscussion');
    rec('T-default', !!sh && !!di && di.checked && !sh.checked && !sh.disabled, sh ? 'discussion ' + di.checked + ' shared ' + sh.checked + ' disabled ' + sh.disabled : 'no radios');
    if (!sh) return;
    sh.checked = true; sh.dispatchEvent(new Event('change', { bubbles: true })); await sleep(400);
    var vo = (JR.buildStateObject() || {}).viewOptions || {};
    rec('T-on', window._penumbraJournalNotesMode === 'shared' && vo.journalNotesMode === 'shared', 'saved: ' + JSON.stringify(vo.journalNotesMode));
    await until(function () { return count(K3) === ''; }, 2000);
    rec('T-live', count(K3) === '' && preview(K3) === 'Follow up · next week.', 'the cells redrawn as a Shared note: count ' + JSON.stringify(count(K3)));
    di.checked = true; di.dispatchEvent(new Event('change', { bubbles: true })); await sleep(400);
    vo = (JR.buildStateObject() || {}).viewOptions || {};
    rec('T-off', !('journalNotesMode' in vo) && count(K3) === '3', 'Discussion is not written: ' + JSON.stringify(vo.journalNotesMode) + ' count ' + count(K3));
    document.querySelector('#journalNotesDefs .journal-notes-def-remove').click(); await sleep(300);   // (2026-12-28, ncols) its line, and the type with it
    rec('T-needs-notes', !document.getElementById('journalNotesModeShared') && !document.querySelector('#journalNotesDefs .journal-notes-type'), 'no Notes column: the type is not offered');
  };
  S.restore = async function () {
    var sh = document.getElementById('journalNotesModeShared');
    rec('T-restore', !!sh && sh.checked && window._penumbraJournalNotesMode === 'shared', sh ? 'checked ' + sh.checked : 'no radio');
  };
  // ---- the cards' panel (penumbra_cards.js draws it through this API) ---------------------------------
  S.inline = async function () {
    var I = window.Penumbra.journalInlineNotes;
    var host = document.createElement('div'); host.id = 'snInline'; document.body.appendChild(host);
    host.innerHTML = I.html(K3, 'Contacts');
    var p = host.firstChild;
    rec('I-html', p.classList.contains('pnb-sharednote') && p.classList.contains('journal-rownote-inline') && p.querySelector('.journal-rownote-inlinelbl').textContent === 'Contacts'
        && p.querySelector('.pnb-sharednote-text').innerHTML === 'Follow up<br>next week.' && !!p.querySelector('.pnb-sharednote-editbtn'), p.outerHTML.slice(0, 300));
    var ok = I.compose(p, 'call Tuesday'); await sleep(80);
    var t = p.querySelector('.pnb-sharednote-input');
    rec('I-compose', ok === true && !!t && val(t) === BASE3 + '\ncall Tuesday' && p.classList.contains('is-composing'), 'Add a note (menu / Quick actions): the text on a line of its own: ' + JSON.stringify(t && val(t)));
    I.close(p, false); await sleep(50);
    host.innerHTML = I.html(K3, 'Contacts'); p = host.firstChild;
    clickEl(p.querySelector('.pnb-sharednote-editbtn')); await sleep(80);
    t = p.querySelector('.pnb-sharednote-input');
    rec('I-draft', !!t && val(t) === BASE3 + '\ncall Tuesday', 'a panel redrawn away keeps the edit as a draft: ' + JSON.stringify(t && val(t)));
    rec('I-escape', I.escape(t) === true && !p.querySelector('.pnb-sharednote-input'), 'the cards\' Escape folds the box');
  };
  // ---- Discussion, as before ---------------------------------------------------------------------------
  S.discussion = async function () {
    rec('C-cell', count(K3) === '3' && preview(K3) === 'Follow up next week.', 'count ' + count(K3) + ' preview ' + JSON.stringify(preview(K3)));
    await openCard(K3);
    rec('C-card', !box() && card().querySelectorAll('.journal-rownote-item').length === 3 && !!card().querySelector('.journal-rownote-input'), 'the thread and its composer');
    rec('C-flat', window.Penumbra.journalRowNotesText(K3).indexOf('2026-10-01 Pat Doe: First look done.') === 0, JSON.stringify(window.Penumbra.journalRowNotesText(K3)));
  };

  // ===== (2026-12-23, fsweep) files in a row's note card and in the Shared note ==================================
  // Their own server: notes in V.notes by row key; V.rule(action, body) may hold an answer (gate: V.gate()), refuse it
  // ({ status, body }) or drop it ({ drop: true }: no answer, with saved: true the note is in all the same). V.log: what was sent.
  function dayIn(sel) { var x = card().querySelector(sel), D = window.Penumbra.dayBox; return !x ? null : D ? D.get(x) : x.value; }   // (2026-12-24, daybox) the day a file's date box holds
  // real keys, pressed by run.py (over CDP) where the focus is: a string is typed, ['Tab'] is one key
  async function realKeys() { for (var i = 0; i < arguments.length; i++) { window.__KEYASK = arguments[i]; await until(function () { return !window.__KEYASK; }, 8000); } await sleep(60); }
  function fsServer() {
    var V = { notes: {}, nid: 8000, log: [], rule: null, types: [], also: null, blind: false, hidden: 0, notice: null };
    function each(f) { Object.keys(V.notes).forEach(function (k) { V.notes[k].forEach(function (n) { f(n, k); }); }); }
    V.find = function (id) { var h = null; each(function (n) { if (String(n.ID) === String(id)) h = n; }); return h; };
    V.put = function (key, text, more) {
      V.nid++;
      var n = Object.assign({ ID: String(V.nid), REPORT_ID: 7, SCOPE: 'row', ROW_KEY: key, NOTE_TEXT: text, CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Lo', CREATED_AT: '2026-11-01 12:' + String(10 + (V.nid % 50)) + ':00', PARENT_ID: null, IS_PRIVATE: 0, MENTIONS: '' }, more || {});
      V.notes[key] = (V.notes[key] || []).concat([n]);
      return n;
    };
    V.drop = function (f) { Object.keys(V.notes).forEach(function (k) { V.notes[k] = V.notes[k].filter(function (n) { return !f(n); }); }); };
    V.on = function (key) { return JSON.stringify((V.notes[key] || []).map(function (n) { return [n.NOTE_TEXT, n.ATTACH_NAME || ''].join('|'); })); };
    V.sent = function (a) { return V.log.filter(function (b) { return b.action === a; }); };
    V.gate = function () { var g = {}; g.p = new Promise(function (r) { g.open = r; }); return g; };
    function ok(b) { return { status: 200, body: Object.assign({ status: 'success' }, b) }; }
    function no(st, b) { return { status: st, body: Object.assign({ status: 'error' }, b) }; }
    function apply(a, b) {
      var n, reps, f = b.attachment;
      if (a === 'add') {
        var roots = (V.notes[b.row_key] || []).filter(function (x) { return !x.PARENT_ID; });
        if (b.parent_id && !V.find(b.parent_id)) return no(404, { code: 'parent_gone', message: 'The note you are replying to was deleted.' });
        if (!b.parent_id && J.shared && roots.length) return no(409, { conflict: true, message: 'Someone wrote this row\'s note a moment ago.', current: JSON.parse(JSON.stringify(roots[roots.length - 1])) });
        n = V.put(b.row_key, b.note_text || '', { PARENT_ID: b.parent_id ? String(b.parent_id) : null, IS_PRIVATE: String(b['private']) === '1' ? 1 : 0, ATTACH_NAME: f ? f.name : null, ATTACH_SIZE: f ? f.size : null, ATTACH_MIME: f ? f.type : null });
        return ok({ message: 'Note saved.', mention_results: [], reply_results: [], attachment: f ? { note_id: n.ID, name: f.name } : undefined });
      }
      n = V.find(b.note_id);
      if (a === 'edit') {
        if (!b.note_id) return no(400, { message: 'note_id is required.' });
        if (!n) return no(404, { message: 'Note not found.' });
        if (J.shared && b.base_text !== n.NOTE_TEXT) return no(409, { conflict: true, message: 'Someone changed this row\'s note since you opened it.', current: JSON.parse(JSON.stringify(n)) });
        n.NOTE_TEXT = b.note_text; n.CREATED_BY = 'kim'; n.AUTHOR_NAME = 'Kim Lo';
        return ok({ message: 'Note updated.', mention_results: V.told || [], mail_notice: V.notice || undefined });
      }
      if (!n) return no(404, { message: 'Note not found.' });
      if (a === 'delete') {
        reps = (V.notes[n.ROW_KEY] || []).filter(function (x) { return String(x.PARENT_ID) === String(n.ID); });
        if (!Array.isArray(b.reply_ids) || reps.some(function (x) { return b.reply_ids.map(String).indexOf(String(x.ID)) < 0; })) return no(409, { code: 'new_replies', message: 'Someone replied since.' });
        V.drop(function (x) { return x === n || reps.indexOf(x) >= 0 || (V.also || []).indexOf(String(x.ID)) >= 0; });
        return ok({ deleted: 1 + reps.length, also_deleted: V.also || undefined });
      }
      if (a === 'set_private') { n.IS_PRIVATE = b['private'] ? 1 : 0; return ok({ audience: [], files_hidden: V.hidden || undefined }); }
      return ok({});
    }
    window.__FS = function (url, opts) {
      var m = /[?&]action=([a-z_]+)/.exec(url), a = m ? m[1] : null, b = null;
      if (!a && opts.data instanceof FormData) { b = {}; opts.data.forEach(function (v, k) { b[k] = (v && v.name !== undefined && v.size !== undefined) ? { name: v.name, size: v.size, type: v.type } : v; }); a = b.action; }
      else if (!a && opts.data) { b = JSON.parse(opts.data); a = b.action; }
      if (a === 'row_notes') return { wait: 30, then: function () { var c = {}; Object.keys(V.notes).forEach(function (k) { if (V.notes[k].length) c[k] = V.notes[k].length; }); return ok({ counts: c, notes: JSON.parse(JSON.stringify(V.notes)), private_ready: 1, files_kept: 30, doc_types: V.types }); } };
      if (a === 'row_notes_one') return { wait: 30, then: function () { return V.blind ? { status: 0 } : ok({ kind: 'row', notes: JSON.parse(JSON.stringify(V.notes[decodeURIComponent((/[?&]row_key=([^&]*)/.exec(url) || [])[1] || '')] || [])) }); } };
      if (a === 'check_access' && V.access) return { wait: 30, then: function () { return ok({ results: V.access }); } };
      if (['add', 'edit', 'delete', 'set_private'].indexOf(a) < 0) return null;
      V.log.push(b);
      var r = (V.rule && V.rule(a, b)) || {};
      return { wait: 30, gate: r.gate ? r.gate.p : null, then: function () {
        if (r.drop) { if (r.saved) apply(a, b); return { status: 0 }; }
        return r.status ? no(r.status, r.body) : apply(a, b);
      } };
    };
    return V;
  }
  function fsLeave() { var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }   // would leaving the page ask now?
  function fsReload() { return new Promise(function (r) { window.Penumbra.loadJournalRowNotes(function () { setTimeout(r, 120); }); }); }
  function fsKey(i) { return window.__keyOf(window.__rowsFixture[i]); }
  function fsIn() { var c = card(); return c ? c.querySelector('.journal-rownote-input') : null; }
  function fsText() { return val(fsIn()); }
  function fsFile() { var c = card(); return c ? c.querySelector('.journal-rownote-compose .journal-attach-input') : null; }
  function fsPill() { var c = card(); return c ? Array.prototype.map.call(c.querySelectorAll('.journal-attach-pill-name'), function (x) { return x.textContent; }).join(',') : null; }
  function fsStat() { var c = card(), s = c && c.querySelector('.journal-rownote-status'); return s ? s.textContent : null; }
  function fsPriv() { var c = card(), p = c && c.querySelector('.journal-rownote-private'); return !!p && p.checked; }
  function fsPost() { clickEl(card().querySelector('.journal-rownote-post')); }
  function fsToast() { return (document.getElementById('action_overlay') || {}).textContent || ''; }
  async function fsClose() { var x = card() && card().querySelector('.journal-rownote-close'); if (x) clickEl(x); await sleep(60); }
  async function fsAgain(k) { await fsClose(); await openCard(k); return fsText(); }
  function fsFail(g) { return function (a) { return (a === 'add' || a === 'edit') ? { gate: g, status: 500, body: { message: 'Failed to save note.' } } : null; }; }
  function fsHold(g) { return function (a) { return (a === 'add' || a === 'edit') ? { gate: g } : null; }; }

  // ---- what is typed or picked while a note is on its way, and what a failed one brings back ----
  S.fsdraft = async function () {
    var V = fsServer(), g, k, s;
    await fsReload();
    k = fsKey(3); g = V.gate(); V.rule = fsHold(g);
    await openCard(k); setVal(fsIn(), 'one'); fsPost(); await sleep(60);
    setVal(fsIn(), 'two'); pick(fsFile(), [mkFile('next.pdf')]); await sleep(40);
    s = await fsAgain(k);
    rec('FS-keep-typed', s === 'two' && fsPill() === 'next.pdf', 'closed while the first is on its way, opened again: ' + JSON.stringify([s, fsPill()]));
    g.open(); await until(function () { return card().querySelectorAll('.journal-rownote-item').length === 1; }, 4000);
    rec('FS-land-paint', card().querySelectorAll('.journal-rownote-item').length === 1 && fsText() === 'two', 'the card opened again shows the note that landed, its box as it was: ' + JSON.stringify([card().querySelectorAll('.journal-rownote-item').length, fsText()]));
    s = await fsAgain(k);
    rec('FS-land-keeps', s === 'two' && fsPill() === 'next.pdf' && V.on(k) === '["one|"]', 'the draft outlives the note that landed: ' + JSON.stringify([s, fsPill()]) + ' ' + V.on(k));
    await fsClose();

    k = fsKey(4); g = V.gate(); V.rule = fsHold(g);
    await openCard(k); setVal(fsIn(), 'sent whole'); pick(fsFile(), [mkFile('sent.pdf')]); await sleep(40); fsPost(); await sleep(60);
    s = [await fsAgain(k), fsPill()]; g.open(); await sleep(400); s.push(await fsAgain(k), fsPill());
    rec('FS-sent-no-draft', s.join() === ',,,' && V.on(k) === '["sent whole|sent.pdf"]', 'what was sent is no draft: ' + JSON.stringify(s) + ' ' + V.on(k));
    await fsClose();

    k = fsKey(5); g = V.gate(); V.rule = fsFail(g);
    await openCard(k); setVal(fsIn(), 'one'); pick(fsFile(), [mkFile('first.pdf')]); await sleep(40); fsPost(); await sleep(60);
    await fsAgain(k); setVal(fsIn(), 'two'); await fsClose(); g.open(); await sleep(400);
    await openCard(k);
    rec('FS-fail-newer', fsText() === 'one\ntwo' && fsPill() === 'first.pdf', 'failed after a newer draft was kept: both texts, the file: ' + JSON.stringify([fsText(), fsPill()]));
    setVal(fsIn(), ''); await fsClose();

    k = fsKey(6); g = V.gate(); V.rule = fsFail(g);
    await openCard(k); setVal(fsIn(), 'one'); pick(fsFile(), [mkFile('first.pdf')]); await sleep(40); fsPost(); await sleep(60);
    await fsAgain(k); g.open(); await sleep(400);
    rec('FS-fail-open', fsText() === 'one' && fsPill() === 'first.pdf' && /back in the row's box/.test(fsToast()), 'failed with the card open again: in its box, and said: ' + JSON.stringify([fsText(), fsPill(), fsToast()]));
    s = await fsAgain(k);
    rec('FS-fail-stays', s === 'one' && fsPill() === 'first.pdf', 'closed and opened again: ' + JSON.stringify([s, fsPill()]));
    await fsClose();

    k = fsKey(7); g = V.gate(); V.rule = fsFail(g);
    await openCard(k); setVal(fsIn(), 'one'); pick(fsFile(), [mkFile('first.pdf')]); await sleep(40); fsPost(); await sleep(60);
    await fsAgain(k); setVal(fsIn(), 'two'); pick(fsFile(), [mkFile('second.pdf')]); await sleep(40); g.open(); await sleep(400);
    rec('FS-fail-files', fsText() === 'one\ntwo' && fsPill() === 'second.pdf' && /"first\.pdf" could not be kept/.test(fsToast()), 'two files, one box: the file left out is named: ' + JSON.stringify([fsText(), fsPill(), fsToast()]));
    await fsClose();

    k = fsKey(8); g = V.gate(); V.rule = fsFail(g);
    try { localStorage.removeItem('penumbra_journal_private'); } catch (e) { }
    await openCard(k); setVal(fsIn(), 'for me only'); var pb = card().querySelector('.journal-rownote-private'); pb.checked = true; fsPost(); await sleep(60);
    await fsClose(); g.open(); await sleep(400);
    s = await fsAgain(k);
    rec('FS-fail-priv', s === 'for me only' && fsPriv() && localStorage.getItem('penumbra_journal_private') === null, 'a private note comes back with Private ticked, and nothing is remembered: ' + JSON.stringify([s, fsPriv(), localStorage.getItem('penumbra_journal_private')]));
    await fsClose();

    // text typed behind a private note, the card closed: private too
    k = fsKey(9); g = V.gate(); V.rule = fsHold(g);
    await openCard(k); setVal(fsIn(), 'for me only'); card().querySelector('.journal-rownote-private').checked = true; fsPost(); await sleep(60);
    setVal(fsIn(), 'and this'); await fsClose(); g.open(); await sleep(400);
    s = await fsAgain(k);
    rec('FS-keep-priv', s === 'and this' && fsPriv(), JSON.stringify([s, fsPriv()]));
    setVal(fsIn(), ''); await fsClose();

    // a file's type and dates, kept with it
    V.types = [{ name: 'Certificate', group: '', months: 12 }]; await fsReload();
    k = fsKey(10); g = V.gate(); V.rule = fsFail(g);
    await openCard(k); pick(fsFile(), [mkFile('cert.pdf')]); await sleep(60);
    var sel = card().querySelector('.journal-doc-type'); sel.selectedIndex = 1; sel.dispatchEvent(new Event('change', { bubbles: true }));
    var dd = card().querySelector('.journal-doc-date'); dd.value = '2026-10-01'; dd.dispatchEvent(new Event('input', { bubbles: true }));
    await fsAgain(k); sel = card().querySelector('.journal-doc-type'); dd = card().querySelector('.journal-doc-date');
    rec('FS-draft-doc', fsPill() === 'cert.pdf' && !!sel && sel.selectedIndex === 1 && dayIn('.journal-doc-date') === '2026-10-01' && dayIn('.journal-doc-exp') === '2027-10-01', 'closed and opened again, not sent: ' + JSON.stringify([fsPill(), sel && sel.selectedIndex, dd && dd.value]));
    fsPost(); await sleep(60); await fsClose(); g.open(); await sleep(400); await openCard(k);
    sel = card().querySelector('.journal-doc-type'); dd = card().querySelector('.journal-doc-date'); var ex = card().querySelector('.journal-doc-exp');
    rec('FS-fail-doc', fsPill() === 'cert.pdf' && !!sel && sel.options[sel.selectedIndex].getAttribute('data-name') === 'Certificate' && dayIn('.journal-doc-date') === '2026-10-01' && dayIn('.journal-doc-exp') === '2027-10-01', 'the file with its type and dates: ' + JSON.stringify([fsPill(), sel && sel.selectedIndex, dd && dd.value, ex && ex.value]));
    await fsClose();

    // a reply comes back a reply
    k = fsKey(11); V.rule = null; var root = V.put(k, 'question', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload();
    g = V.gate(); V.rule = fsFail(g);
    await openCard(k); clickEl(card().querySelector('.journal-rownote-reply-btn')); await sleep(40); setVal(fsIn(), 'answer'); fsPost(); await sleep(60);
    await fsClose(); g.open(); await sleep(400); await openCard(k); V.rule = null; fsPost(); await sleep(400);
    var p = V.sent('add').pop();
    rec('FS-fail-reply', p.note_text === 'answer' && String(p.parent_id) === root.ID, JSON.stringify([p.note_text, p.parent_id]));
    await fsClose();
    // written behind a reply in a private thread: for the same people, so private
    k = fsKey(12); root = V.put(k, 'between us', { IS_PRIVATE: 1 }); await fsReload(); g = V.gate(); V.rule = fsHold(g);
    await openCard(k); clickEl(card().querySelector('.journal-rownote-reply-btn')); await sleep(40); setVal(fsIn(), 'answer'); fsPost(); await sleep(60);
    setVal(fsIn(), 'one more thing'); await fsClose(); g.open(); await sleep(400);
    s = await fsAgain(k);
    rec('FS-keep-reply-priv', s === 'one more thing' && fsPriv(), JSON.stringify([s, fsPriv()]));
    setVal(fsIn(), ''); await fsClose();
    // a card's own notes panel, taken away by the page while its note is on its way
    var I = window.Penumbra.journalInlineNotes, host = document.createElement('div'), pn;
    function q(x) { return pn.querySelector(x); }
    document.body.appendChild(host); k = fsKey(13); g = V.gate(); V.rule = fsFail(g); host.innerHTML = I.html(k, 'Notes'); pn = host.firstElementChild;
    I.compose(pn); await sleep(40); setVal(q('.journal-rownote-input'), 'one'); q('.journal-rownote-private').checked = true; clickEl(q('.journal-rownote-post')); await sleep(60);
    setVal(q('.journal-rownote-input'), 'two'); pick(q('.journal-attach-input'), [mkFile('next.pdf')]); await sleep(40);
    I.close(pn); s = !q('.journal-rownote-compose'); g.open(); await sleep(400); I.compose(pn); await sleep(60);
    p = [val(q('.journal-rownote-input')), (q('.journal-attach-pill-name') || {}).textContent, q('.journal-rownote-private').checked];
    rec('FS-inline-taken', s && JSON.stringify(p) === '["one\\ntwo","next.pdf",true]', JSON.stringify([s].concat(p)));
    // ...but its Cancel waits for a note on its way
    g = V.gate(); V.rule = fsHold(g); clickEl(q('.journal-rownote-post')); await sleep(60); I.close(pn, true); s = !!q('.journal-rownote-compose'); g.open(); await sleep(400);
    rec('FS-inline-waits', s && V.on(k) === '["one\\ntwo|next.pdf"]', JSON.stringify([s, V.on(k)]));
    host.remove();
  };
  // ---- what is checked before a note is sent, sent with it, and said when no answer came ----
  S.fspost = async function () {
    var V = fsServer(), k = fsKey(3), p, n0;
    V.types = [{ name: 'Certificate', group: '', months: 12 }];
    await fsReload(); await openCard(k);
    setVal(fsIn(), 'with a file'); pick(fsFile(), [mkFile('a "b".pdf')]); await sleep(60); fsPost(); await sleep(400);
    p = V.sent('add')[0] || {};
    rec('FS-name', p.file_name === 'a "b".pdf' && !!p.row_snapshot, 'the file\'s name as this computer has it: ' + JSON.stringify([p.file_name, p.attachment && p.attachment.name]));

    n0 = V.log.length;
    var dt = new DataTransfer(); dt.items.add(new File([], 'nothing.pdf', { type: 'application/pdf' })); fsFile().files = dt.files;   // as it was picked before it was emptied: no change event
    fsPost(); await sleep(150);
    rec('FS-empty', V.log.length === n0 && fsStat() === '"nothing.pdf" is empty.', JSON.stringify(fsStat()));
    fsFile().value = '';

    pick(fsFile(), [mkFile('cert.pdf')]); await sleep(60);
    var ex = card().querySelector('.journal-doc-exp'); card().querySelector('.journal-doc-date').value = '2026-10-01'; ex.value = '2026-09-01';
    fsPost(); await sleep(150);
    rec('FS-dates', V.log.length === n0 && /cannot expire before its own date/.test(fsStat()) && document.activeElement === ex && fsPill() === 'cert.pdf', 'nothing sent, the reader in the box that is wrong: ' + JSON.stringify([V.log.length - n0, fsStat()]));

    ex.value = ''; var sel = card().querySelector('.journal-doc-type'); sel.selectedIndex = 1; setVal(fsIn(), 'its text');
    V.rule = function () { return { status: 400, body: { code: 'doc_type', field: 'doc_type', message: 'The type is not on the list any more.', types: [{ name: 'Letter', group: '', months: null }] } }; };
    fsPost(); await sleep(250); sel = card().querySelector('.journal-doc-type');
    rec('FS-type', fsStat() === 'The type is not on the list any more.' && /Letter/.test(sel.textContent) && document.activeElement === sel && fsText() === 'its text' && fsPill() === 'cert.pdf' && dayIn('.journal-doc-date') === '2026-10-01',
        'the types as they are now, the reader at the picker, all else kept: ' + JSON.stringify([fsStat(), sel.textContent, fsText(), fsPill()]));
    clickEl(card().querySelector('.journal-attach-clear')); V.rule = null; setVal(fsIn(), '');

    // no answer: saved all the same
    n0 = V.sent('add').length; V.rule = function (a) { return a === 'add' ? { drop: true, saved: true } : null; };
    setVal(fsIn(), 'did it arrive'); fsPost(); await sleep(300); var mid = fsStat(); await until(function () { return /saved\./.test(fsStat()); }, 6000);
    rec('FS-noans-saved', /looking whether/.test(mid) && fsStat() === 'The answer did not come back, but your note is saved.' && fsText() === '' && V.sent('add').length === n0 + 1, JSON.stringify([mid, fsStat(), fsText(), V.sent('add').length - n0]));
    // ...not saved
    V.rule = function (a) { return a === 'add' ? { drop: true } : null; };
    setVal(fsIn(), 'lost on the way'); fsPost(); await sleep(80); V.put(k, 'from someone else', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await until(function () { return /not in the list/.test(fsStat()); }, 6000);
    rec('FS-noans-not', fsStat() === 'No answer came back and the note is not in the list. Look again in a moment before you try again.' && fsText() === 'lost on the way' && V.sent('add').length === n0 + 2, JSON.stringify([fsStat(), fsText(), V.sent('add').length - n0]));
    rec('FS-noans-list', /from someone else/.test(card().querySelector('.journal-rownote-list').textContent), 'the list it points to is the one just read: ' + JSON.stringify(card().querySelector('.journal-rownote-list').textContent));
    // ...and the list not read either
    V.blind = true; fsPost(); await until(function () { return /may have been/.test(fsStat()); }, 6000); V.blind = false;
    rec('FS-noans-blind', fsStat() === 'No answer came back, so it may have been saved. Look at the list before you try again.' && fsText() === 'lost on the way' && V.sent('add').length === n0 + 3, JSON.stringify([fsStat(), fsText()]));
    // an edit
    setVal(fsIn(), ''); V.rule = null; await fsReload(); await fsClose(); await openCard(k);
    clickEl(card().querySelector('.journal-rownote-edit-btn')); await sleep(60);
    V.rule = function (a) { return a === 'edit' ? { drop: true, saved: true } : null; };
    setVal(fsIn(), 'edited'); fsPost(); await until(function () { return /edit is saved/.test(fsStat()); }, 6000);
    rec('FS-noans-edit', /your edit is saved/.test(fsStat()) && fsText() === '' && V.sent('edit').length === 1, JSON.stringify([fsStat(), fsText(), V.sent('edit').length]));

    // a file picked while a private note is sent: Private held for it
    var g = V.gate(); V.rule = fsHold(g); card().querySelector('.journal-rownote-private').checked = true;
    setVal(fsIn(), 'for me only'); fsPost(); await sleep(60); pick(fsFile(), [mkFile('mine.pdf')]); await sleep(40); g.open(); await sleep(400);
    rec('FS-next-priv', fsText() === '' && fsPill() === 'mine.pdf' && fsPriv() && /file you picked since is still attached, with Private ticked/.test(fsStat()), JSON.stringify([fsText(), fsPill(), fsPriv(), fsStat()]));
    await fsClose();
  };
  // ---- an edit that failed after its card closed ----
  S.fsedit = async function () {
    var V = fsServer(), k = fsKey(3), g, s;
    V.put(k, 'as it was'); await fsReload();
    g = V.gate(); V.rule = function (a) { return a === 'edit' ? { gate: g, status: 409, body: { code: 'not_latest', message: 'Someone has written on this row since.' } } : null; };
    await openCard(k); clickEl(card().querySelector('.journal-rownote-edit-btn')); await sleep(60); setVal(fsIn(), 'edited'); fsPost(); await sleep(60);
    await fsAgain(k); setVal(fsIn(), 'newer'); await fsClose(); g.open(); await sleep(400); await openCard(k);
    rec('FS-edit-newer', fsText() === 'edited\nnewer', 'an edit refused for good above the draft kept since: ' + JSON.stringify(fsText()));
    setVal(fsIn(), ''); await fsClose();
    g = V.gate(); V.rule = fsFail(g);
    await openCard(k); clickEl(card().querySelector('.journal-rownote-edit-btn')); await sleep(60); setVal(fsIn(), 'edited'); fsPost(); await sleep(60);
    await fsAgain(k); g.open(); await sleep(400);
    rec('FS-edit-open', fsText() === 'edited' && card().querySelector('.journal-rownote-post').textContent === 'Save' && /open again in the row's card/.test(fsToast()), 'failed with the card open again: the edit is open in it: ' + JSON.stringify([fsText(), card().querySelector('.journal-rownote-post').textContent, fsToast()]));
    V.rule = null; fsPost(); await sleep(400);
    rec('FS-edit-saves', V.on(k) === '["edited|"]', V.on(k));
    await fsClose();
    // the note deleted while it is edited, its card still open: what stood in the box before the edit stays too
    var fsEditBtn = function (t) { return [].slice.call(card().querySelectorAll('.journal-rownote-item')).filter(function (x) { return x.textContent.indexOf(t) !== -1; })[0].querySelector('.journal-rownote-edit-btn'); };
    k = fsKey(4); V.put(k, 'mine to edit'); await fsReload(); V.rule = function (a) { return a === 'edit' ? { status: 404, body: { message: 'gone' } } : null; };
    await openCard(k); setVal(fsIn(), 'before the edit'); clickEl(fsEditBtn('mine to edit')); await sleep(60); setVal(fsIn(), 'edited'); fsPost(); await sleep(400);
    rec('FS-edit-before', fsText() === 'before the edit\nedited' && /Your text is still here: Post adds it as a new note\. What you had written before the edit is above it\.$/.test(fsStat()) && !fsPriv(), JSON.stringify([fsText(), fsStat(), fsPriv()]));
    setVal(fsIn(), ''); await fsClose();
    // ...and stays among the people it was for: a reply in a private thread, put aside by the edit of a note everyone sees
    k = fsKey(5); V.put(k, 'between us', { IS_PRIVATE: 1 }); V.put(k, 'mine to edit'); await fsReload();
    await openCard(k); clickEl([].slice.call(card().querySelectorAll('.journal-rownote-item')).filter(function (x) { return x.textContent.indexOf('between us') !== -1; })[0].querySelector('.journal-rownote-reply-btn')); await sleep(40);
    setVal(fsIn(), 'an answer for you'); clickEl(fsEditBtn('mine to edit')); await sleep(60); setVal(fsIn(), 'edited'); fsPost(); await sleep(400);
    rec('FS-edit-before-priv', fsText() === 'an answer for you\nedited' && fsPriv() && /is above it\. It was private, so Private is ticked/.test(fsStat()), JSON.stringify([fsText(), fsPriv(), fsStat()]));
    V.rule = null; setVal(fsIn(), ''); await fsClose();
  };
  // ---- what is typed after Save of an edit; two edits of one row that both fail ----
  S.fsedtyped = async function () {
    var V = fsServer(), I = window.Penumbra.journalInlineNotes, k, n, g, s, h, p;
    async function begin(i, t) { k = fsKey(i); V.rule = null; n = V.put(k, 'as it was'); await fsReload(); await openCard(k); await fsEditOf(n); setVal(fsIn(), 'edited'); g = V.gate(); V.rule = fsHold(g); fsPost(); await sleep(60); setVal(fsIn(), t); g.open(); await sleep(400); V.rule = null; }
    await begin(3, 'edited and more'); s = [fsText(), fsStat(), V.on(k), card().querySelector('.journal-rownote-post').textContent];
    rec('FS-edit-typed', s.join('/') === 'edited and more/Note updated. What you typed since is still in the box: Save again./["edited|"]/Save', JSON.stringify(s));
    fsPost(); await sleep(400); s = [V.on(k), fsText(), fsStat()];
    rec('FS-edit-typed-saves', s.join('/') === '["edited and more|"]//Note updated.', 'saved again: ' + JSON.stringify(s)); await fsClose();
    await begin(4, ''); s = [fsText(), fsStat(), V.on(k), card().querySelector('.journal-rownote-post').textContent];
    rec('FS-edit-typed-blank', s.join('/') === '/Note updated./["edited|"]/Post', 'the box emptied meanwhile: nothing more to save: ' + JSON.stringify(s)); await fsClose();
    // in a card's own notes: its box stays open over it
    k = fsKey(5); n = V.put(k, 'as it was'); await fsReload(); h = document.createElement('div'); document.body.appendChild(h); h.innerHTML = I.html(k, 'Notes'); p = h.firstElementChild;
    clickEl(p.querySelector('.journal-rownote-edit-btn')); await sleep(80); setVal(p.querySelector('.journal-rownote-input'), 'edited'); g = V.gate(); V.rule = fsHold(g); clickEl(p.querySelector('.journal-rownote-post')); await sleep(60);
    setVal(p.querySelector('.journal-rownote-input'), 'edited and more'); g.open(); await sleep(400); s = [val(p.querySelector('.journal-rownote-input')), V.on(k)];
    V.rule = null; if (p.querySelector('.journal-rownote-post')) clickEl(p.querySelector('.journal-rownote-post')); await sleep(400); s.push(V.on(k), !!p.querySelector('.journal-rownote-input'));
    rec('FS-edit-typed-inline', s.join('/') === 'edited and more/["edited|"]/["edited and more|"]/false', JSON.stringify(s)); h.remove();
  };
  S.fsedtwo = async function () {
    var V = fsServer(), k, a, b, ga, gb, s, BEHIND = 'Your edit is kept behind the other one on this row that is not saved: the card opens on it once that one is saved or cancelled.';
    function behind(t) { return fsToast().indexOf(BEHIND + ' It reads: \u201c' + t + '\u201d') >= 0; }   // the messages stack: each part has a text of its own
    async function begin(i, w) {   // A saved and its card closed, then B saved; both answers wait
      k = fsKey(i); V.rule = null; a = V.put(k, 'note A'); b = V.put(k, 'note B'); await fsReload(); await openCard(k); ga = V.gate(); gb = V.gate();
      V.rule = function (x, y) { return x === 'edit' ? { gate: String(y.note_id) === String(a.ID) ? ga : gb, status: 500, body: { message: 'Failed to save note.' } } : null; };
      await fsEditOf(a); setVal(fsIn(), 'A ' + w); fsPost(); await sleep(60); await fsClose(); await openCard(k); await fsEditOf(b); setVal(fsIn(), 'B ' + w); fsPost(); await sleep(60);
    }
    async function next(save) { await openCard(k); await sleep(80); var t = fsText(); if (save && t) { fsPost(); await sleep(400); } else if (t) { clickEl(card().querySelector('.journal-rownote-edit-cancel')); await sleep(60); } await fsClose(); return t; }
    await begin(3, 'edited'); await fsClose(); ga.open(); await sleep(400); s = [/and the card opens on it to save again/.test(fsToast())]; gb.open(); await sleep(400); s.push(behind('B edited'));
    V.rule = null; s.push(await next(true), await next(true), await next(true), V.on(k));
    rec('FS-edit-two', s.join('/') === 'true/true/A edited/B edited//["A edited|","B edited|"]', 'both failed after the card closed: one after the other: ' + JSON.stringify(s));
    // the first one is open in the card again as the second fails; this time it is given up
    await begin(4, 'again'); await fsClose(); await openCard(k); ga.open(); await sleep(400); s = [fsText()]; gb.open(); await sleep(400); s.push(fsText(), behind('B again'));
    V.rule = null; clickEl(card().querySelector('.journal-rownote-edit-cancel')); await sleep(60); await fsClose(); s.push(await next(true), await next(true), V.on(k));
    rec('FS-edit-two-open', s.join('/') === 'A again/A again/true/B again//["note A|","B again|"]', 'the first given up in the open card: ' + JSON.stringify(s));
    // one fails while another note of the row is being edited in the card
    k = fsKey(5); V.rule = null; a = V.put(k, 'note A'); b = V.put(k, 'note B'); await fsReload(); await openCard(k); gb = V.gate(); V.rule = fsFail(gb);
    await fsEditOf(b); setVal(fsIn(), 'B by hand'); fsPost(); await sleep(60); await fsClose(); await openCard(k); await fsEditOf(a); setVal(fsIn(), 'A by hand'); gb.open(); await sleep(400);
    s = [fsText(), behind('B by hand')]; V.rule = null; fsPost(); await sleep(400); await fsClose(); s.push(await next(true), V.on(k));
    rec('FS-edit-two-hand', s.join('/') === 'A by hand/true/B by hand/["A by hand|","B by hand|"]', JSON.stringify(s));
  };
  // ---- (2026-12-24, daybox) a file's dates typed with real keys in the card: as on paper, and none of the page's own keys (/ finds, . opens) in the way ----
  S.dbkeys = async function () {
    var V = fsServer(), k = fsKey(3), s, box = function (c) { return card().querySelector('.journal-doc-' + c); }, on = function () { var a = document.activeElement; return a ? (a.getAttribute('aria-label') || a.className) : ''; };
    V.types = [{ name: 'Certificate', group: '', months: 12 }]; await fsReload(); await openCard(k);
    pick(fsFile(), [mkFile('cert.pdf')]); await sleep(60); box('type').selectedIndex = 1; box('type').dispatchEvent(new Event('change', { bubbles: true })); setVal(fsIn(), 'its text');
    box('date').focus(); await realKeys('1/15/2027'); s = [box('date').value, on()]; await realKeys(['Tab']); s.push(box('date').value, dayIn('.journal-doc-date'), dayIn('.journal-doc-exp'), on());
    rec('DB-keys', s.join('|') === '1/15/2027|pnb-day-in journal-doc-date|01/15/2027|2027-01-15|2028-01-15|Calendar for Dated', 'typed, then left with Tab: ' + JSON.stringify(s));
    await realKeys(['Tab']); s = [on()]; await realKeys('1/15/29'); fsPost(); await sleep(150); var x = box('exp') || document.createElement('i'); s.push(V.sent('add').length, fsStat(), document.activeElement === x, x.getAttribute('aria-invalid'), fsText());
    rec('DB-keys-short-year', s.join('|') === 'pnb-day-in journal-doc-exp|0|\u201cExpires\u201d: type the year in full, with four digits.|true|true|its text', 'typed over the day filled in; nothing sent: ' + JSON.stringify(s));
    if (!box('exp')) return;
    await realKeys('1/1/30'); rec('DB-keys-over', box('exp').value === '1/1/30', 'what is typed after the refusal takes the place of what stood there: ' + box('exp').value);
    await fsAgain(k); s = [box('date').value, box('exp').value, box('exp').getAttribute('aria-invalid'), fsText()];
    rec('DB-keys-draft', s.join('|') === '01/15/2027|1/1/30|true|its text', 'the card closed and opened again, not sent: as it was left: ' + JSON.stringify(s));
    box('exp').select(); await realKeys('2/3/2029', ['Enter']); s = [V.sent('add').length, box('exp').value];
    V.rule = function (a) { return a === 'add' ? { status: 400, body: { code: 'doc_type', field: 'expires_on', message: 'No such day.' } } : null; };
    fsPost(); await sleep(400); s.push(fsStat()); V.rule = null; await realKeys('4/5/2029'); s.push(box('exp').value); var n = V.sent('add').length;
    rec('DB-keys-field', s.join('|') === '0|2/3/2029|No such day.|4/5/2029', 'refused by the server, typed over: ' + JSON.stringify(s));
    fsPost(); await sleep(400); var a = V.sent('add'), p = a[a.length - 1] || {};
    rec('DB-keys-sent', a.length === n + 1 && p.doc_date === '2027-01-15' && p.expires_on === '2029-04-05' && p.doc_type === 'Certificate' && !fsPill(), 'as they were typed: ' + JSON.stringify([s, p.doc_date, p.expires_on, p.doc_type]));
  };
  // ---- a file's type and dates while it is on its way; mention e-mails held back, after an edit ----
  S.fslock = async function () {
    var V = fsServer(), k = fsKey(3), g, s, off = function () { return Array.prototype.map.call(card().querySelectorAll('.journal-attach-selected .journal-docrow select, .journal-attach-selected .journal-docrow input'), function (x) { return x.disabled ? 1 : 0; }).join(''); };
    V.types = [{ name: 'Certificate', group: '', months: 12 }]; V.put(k, 'mine to edit'); await fsReload(); await openCard(k);
    pick(fsFile(), [mkFile('cert.pdf')]); await sleep(60); card().querySelector('.journal-doc-date').value = '2026-10-01';
    g = V.gate(); V.rule = fsFail(g); fsPost(); await sleep(60); s = [off()]; g.open(); await sleep(400); s.push(off(), dayIn('.journal-doc-date'));
    rec('FS-lock', s.join() === '111,000,2026-10-01', 'as sent until the answer, given back when it was refused: ' + JSON.stringify(s));
    g = V.gate(); V.rule = fsHold(g); fsPost(); await sleep(60); pick(fsFile(), [mkFile('next.pdf')]); await sleep(60); s = [off()]; g.open(); await sleep(400); s.push(off(), fsPill());
    rec('FS-lock-next', s.join() === '000,000,next.pdf', 'those of a file picked meanwhile are free: ' + JSON.stringify(s));
    clickEl(card().querySelector('.journal-attach-clear')); V.rule = null; V.notice = 'Mention e-mails are limited to 60 an hour per person.';
    clickEl(card().querySelector('.journal-rownote-edit-btn')); await sleep(60); setVal(fsIn(), 'edited'); fsPost(); await sleep(400);
    s = [fsStat(), card().querySelector('.journal-rownote-status').getAttribute('data-kind')];
    rec('FS-edit-notice', s.join('|') === 'Note updated. ' + V.notice + '|warn', JSON.stringify(s));
    V.access = { lee: { authorized: false, name: 'Lee Park' }, pat: { authorized: true, name: 'Pat Doe' } }; setVal(fsIn(), 'hi @lee and @pat '); fsIn().dispatchEvent(new Event('input', { bubbles: true })); await sleep(700);
    s = (card().querySelector('.journal-rownote-mentionwarn') || {}).textContent;
    rec('FS-mention-warn', s === 'Not on the access list: Lee Park. They will not be emailed about this note, and the report will not open for them until the owner adds them.', JSON.stringify(s));
    setVal(fsIn(), '');
    await fsClose();
  };
  S.fsnotice = async function () {   // ...of a row's Shared note
    var V = fsServer(), k = fsKey(3), s; V.put(k, 'phone: 1', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload();
    V.notice = 'Mention e-mails are limited to 60 an hour per person.'; await fsEdit(k); setVal(ta(), 'phone: 2'); fsSave(); await fsIdle();
    s = [fsSay(), (box().querySelector(':scope > .journal-rownote-status') || document.body).getAttribute('data-kind'), !!ta()];
    rec('FS-sh-notice', s.join('|') === V.notice + '|warn|false', JSON.stringify(s));
    await fsClose();
  };
  // ---- (2026-12-27, ftidy) what was said of a file goes with it; what was said of anything else stays ----
  S.ftsaid = async function () {
    var V = fsServer(), k = fsKey(3), s = [], line = function () { var x = card().querySelector('.journal-rownote-status'); return (x.getAttribute('data-kind') || '-') + ' ' + x.textContent; };
    function no(st, b) { V.rule = function (a) { return a === 'add' ? { status: st, body: b } : null; }; }
    function next() { pick(fsFile(), [mkFile('next.pdf')]); }
    function out() { clickEl(card().querySelector('.journal-attach-clear')); }
    async function one(then, before) { pick(fsFile(), [mkFile('a.pdf')]); await sleep(40); if (before) before(); fsPost(); await sleep(300); var was = line(); then(); await sleep(40); s.push(was + ' > ' + line()); }
    await fsReload(); await openCard(k); setVal(fsIn(), 'with it');
    no(400, { message: 'It is no PDF.' }); await one(next);
    no(409, { code: 'upload', message: 'Send it again.' }); await one(out);
    no(400, { code: 'doc_type', field: 'expires_on', message: 'No such day.' }); await one(next);
    var n0 = V.log.length; await one(next, function () { var dt = new DataTransfer(); dt.items.add(new File([], 'nothing.pdf', { type: 'application/pdf' })); fsFile().files = dt.files; });
    V.types = [{ name: 'Certificate', group: '', months: 12 }]; await fsClose(); await fsReload(); await openCard(k);
    await one(next, function () { card().querySelector('.journal-doc-date').value = '2026-10-01'; card().querySelector('.journal-doc-exp').value = '2026-09-01'; });
    var ab = Blob.prototype.arrayBuffer; V.rule = null; await one(next, function () { Blob.prototype.arrayBuffer = function () { return Promise.reject(new DOMException('gone', 'NotReadableError')); }; }); Blob.prototype.arrayBuffer = ab;   // saved again or deleted on the computer since: the browser cannot read it, and nothing is sent
    rec('FT-said-changed-since', /^error The file was changed, moved or deleted on this computer since it was picked: pick it again\. > - $/.test(s[5]) && V.log.length === n0, JSON.stringify([s[5], V.log.length - n0]));
    var g = V.gate(); V.rule = fsHold(g); fsPost(); await until(function () { return !!card().querySelector('.pnb-upbar-cancel'); }, 4000); clickEl(card().querySelector('.pnb-upbar-cancel')); await sleep(200); var can = line(); next(); await sleep(40); can += ' > ' + line(); g.open(); n0++;   // stopped as it was sent
    rec('FT-said-cancelled-goes', /^warn Sending the file was cancelled: nothing was posted\..* > - $/.test(can), can);
    rec('FT-said-goes', s.length === 6 && s.every(function (x) { return /^error .+ > - $/.test(x); }) && V.log.length === n0 && fsPill() === 'next.pdf' && fsText() === 'with it', JSON.stringify([s, V.log.length - n0, fsPill(), fsText()]));
    s = []; no(400, { code: 'cap', message: 'This report is full.' }); await one(next); no(500, { message: 'Failed to save note.' }); await one(out);
    rec('FT-said-of-the-note-stays', s.length === 2 && s.every(function (x) { x = x.split(' > '); return /^error ./.test(x[0]) && x[0] === x[1]; }), JSON.stringify(s));
    s = []; no(400, { message: 'It is no PDF.' }); await one(function () { card().querySelector('.journal-rownote-status').textContent = 'Something newer.'; next(); });
    rec('FT-said-since-stays', s[0] === 'error It is no PDF. > error Something newer.', JSON.stringify(s));
    s = []; await one(function () { }); V.rule = null; fsPost(); await sleep(400); s.push(line()); next(); await sleep(40); s.push(line());
    rec('FT-said-saved-stays', s[1] === s[2] && !/PDF/.test(s[1]), JSON.stringify(s));
    out(); setVal(fsIn(), ''); await fsClose();
  };
  S.ftsaidsh = async function () {   // ...a Shared note's box: several files, each named in the line
    var line = function () { var x = box().querySelector('.pnb-sharednote-status'); return x ? x.textContent : ''; }, un = async function (i) { clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="' + i + '"]')); await sleep(50); }, s = [];
    await openCard(K3); clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120);
    pick(box().querySelector('.pnb-sharednote-files'), [mkFile('budget.pdf'), mkFile('virus.exe', 'application/octet-stream')]); await sleep(80); s.push(line()); await un(0); s.push(line());
    rec('FT-sh-of-another-stays', /virus\.exe/.test(s[0]) && s[1] === s[0] && !staged().length, JSON.stringify(s));
    var V = fsServer(), k = fsKey(3); V.put(k, 'the note'); await fsClose(); await fsReload(); await fsEdit(k); setVal(ta(), 'the note, more');
    V.rule = function (a, b) { return a === 'add' && b.attachment && b.attachment.name !== 'good.pdf' ? { status: 400, body: { message: 'It is no PDF.' } } : null; };
    pick(box().querySelector('.pnb-sharednote-files'), [mkFile('good.pdf'), mkFile('b1.pdf'), mkFile('b2.pdf')]); await sleep(60); fsSave(); await fsIdle(); await sleep(60);
    s = [JSON.stringify(staged()), line()]; await un(0); s.push(line()); await un(0); s.push(line());
    rec('FT-sh-goes-with-the-last', s[0] === '["b1.pdf","b2.pdf"]' && /"b1\.pdf"/.test(s[1]) && /"b2\.pdf"/.test(s[1]) && s[2] === s[1] && s[3] === 'Your text is saved.', JSON.stringify(s));
    await fsClose();
  };
  S.ftsaidask = async function () {   // ...the question about somebody else's change is no word about a file: it stays until it is answered
    var V = fsServer(), k = fsKey(3), s = [], st = function () { var x = box().querySelector('.pnb-sharednote-status'); return x ? (x.getAttribute('data-kind') || '-') + ' ' + x.textContent : ''; };
    var add = async function (l) { pick(box().querySelector('.pnb-sharednote-files'), l); await sleep(60); s.push(st()); }, un = async function (i) { clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="' + i + '"]')); await sleep(50); s.push(st()); };
    var n = V.put(k, 'theirs, then'); await fsReload(); await fsEdit(k); setVal(ta(), 'mine'); n.NOTE_TEXT = 'theirs, now'; n.CREATED_BY = 'pat'; n.AUTHOR_NAME = 'Pat Doe'; fsSave(); await fsIdle(); await sleep(80); s.push(st());
    await add([mkFile('one.pdf')]); await add([mkFile('tool.exe', 'application/octet-stream')]); await add([mkFile('two.pdf')]); await un(0); await un(0);
    rec('FT-sh-ask-stays', /^warn Changed by Pat Doe .*Save again to replace it with yours, or Cancel to keep theirs\.$/.test(s[0]) && s[1] === s[0] && /^error .*tool\.exe/.test(s[2]) && s[2].slice(-(s[0].length - 5)) === s[0].slice(5) && s[3] === s[0] && s[4] === s[0] && s[5] === s[0] && V.on(k) === '["theirs, now|"]', JSON.stringify(s));
    fsSave(); await fsIdle(); await sleep(80); rec('FT-sh-ask-answered', V.on(k) === '["mine|"]' && !ta(), V.on(k)); await fsClose();
    // ...said on behind why the text cannot be saved as it is; and with the card closed and opened again while it stands, the next Save is asked again
    s = []; n = V.put(k = fsKey(7), 'theirs, then'); await fsReload(); await fsEdit(k); setVal(ta(), 'mine'); n.NOTE_TEXT = 'theirs, now'; n.CREATED_BY = 'pat'; n.AUTHOR_NAME = 'Pat Doe'; fsSave(); await fsIdle(); await sleep(80); s.push(st());
    var n1 = V.log.length; setVal(ta(), new Array(8101).join('x')); fsSave(); await sleep(60); s.push(st()); setVal(ta(), 'mine, longer');
    rec('FT-sh-ask-behind-the-rest', V.log.length === n1 && /^error The note is too long: 8,100 characters/.test(s[1]) && s[1].slice(-(s[0].length - 5)) === s[0].slice(5), JSON.stringify(s));
    await fsClose(); await openCard(k); await sleep(120); var back = [boxText(), st()]; fsSave(); await fsIdle(); await sleep(80); back.push(st(), V.on(k)); fsSave(); await fsIdle(); await sleep(80); back.push(V.on(k));
    rec('FT-sh-ask-again-after-a-close', back[0] === 'mine, longer' && back[1] === '- ' && /^warn Changed by Pat Doe .*Save again to replace it with yours/.test(back[2]) && back[3] === '["theirs, now|"]' && back[4] === '["mine, longer|"]', JSON.stringify(back)); await fsClose();
    // a file that changed on the computer since it was picked, and picked again: what was said goes with the one it was about, though the other has its name
    k = fsKey(4); V.put(k, 'the note'); await fsReload(); await fsEdit(k); s = []; var ab = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { return Promise.reject(new DOMException('gone', 'NotReadableError')); };
    pick(box().querySelector('.pnb-sharednote-files'), [mkFile('scan.pdf')]); await sleep(60); fsSave(); await fsIdle(); await sleep(60); Blob.prototype.arrayBuffer = ab; s.push(st()); await add([mkFile('scan.pdf')]); var two = JSON.stringify(staged()); await un(0);
    rec('FT-sh-picked-again', /scan\.pdf.*pick it again/.test(s[0]) && s[1] === s[0] && two === '["scan.pdf","scan.pdf"]' && s[2] === '- ' && JSON.stringify(staged()) === '["scan.pdf"]', JSON.stringify([s, two, staged()])); await fsClose();
    // what is said of the text stays by a pick and by an x
    k = fsKey(5); V.put(k, 'the note'); await fsReload(); await fsEdit(k); setVal(ta(), 'longer'); s = []; V.rule = function (a) { return a === 'edit' ? { status: 400, body: { message: 'The note is too long.' } } : null; };
    await add([mkFile('tool.exe', 'application/octet-stream')]); await add([mkFile('one.pdf')]); fsSave(); await fsIdle(); await sleep(60); s = [st()]; await add([mkFile('two.pdf')]); await un(0); await un(0);
    rec('FT-sh-of-the-text-stays', /^error .*The note is too long\./.test(s[0]) && s[1] === s[0] && s[2] === s[0] && s[3] === s[0], JSON.stringify(s)); V.rule = null; await fsClose();
    // typed on, and a file refused, while a save was on its way: the next pick takes the words about that file, not that there is more to save
    k = fsKey(6); V.put(k, 'the note'); await fsReload(); await fsEdit(k); setVal(ta(), 'first'); var g = V.gate(); V.rule = fsHold(g); fsSave(); await sleep(80); setVal(ta(), 'first, and more'); pick(box().querySelector('.pnb-sharednote-files'), [mkFile('tool.exe', 'application/octet-stream')]); await sleep(60);
    V.rule = null; g.open(); await fsIdle(); await sleep(60); s = [st()]; await add([mkFile('one.pdf')]); rec('FT-sh-more-to-save-stays', /^warn The note is saved\. What you added since is not: Save again\. "tool\.exe" /.test(s[0]) && s[1] === 'warn The note is saved. What you added since is not: Save again.', JSON.stringify(s)); await fsClose();
    // ...nor who of the people mentioned was not told
    k = fsKey(8); V.put(k, 'the note'); await fsReload(); await fsEdit(k); setVal(ta(), 'hello @zed'); g = V.gate(); V.rule = fsHold(g); V.told = [{ user: 'zed', name: 'Zed', authorized: false, emailed: false }]; fsSave(); await sleep(80); setVal(ta(), 'hello @zed, and more'); pick(box().querySelector('.pnb-sharednote-files'), [mkFile('tool.exe', 'application/octet-stream')]); await sleep(60);
    V.rule = null; g.open(); await fsIdle(); await sleep(60); V.told = null; s = [st()]; await add([mkFile('one.pdf')]); rec('FT-sh-mentions-stay', / "tool\.exe" .*1 of the mentioned people is not on the access list/.test(s[0]) && /^warn The note is saved\. What you added since is not: Save again\. 1 of the mentioned people is not on the access list, so was not emailed and cannot open the report\.$/.test(s[1]), JSON.stringify(s)); await fsClose();
    // the last save's word, under the note, goes as the next edit begins: a file it was refused for is not in that one
    k = fsKey(9); V.put(k, 'the note'); await fsReload(); await fsEdit(k); setVal(ta(), 'the note, more'); g = V.gate(); V.rule = fsHold(g); fsSave(); await sleep(80); pick(box().querySelector('.pnb-sharednote-files'), [mkFile('tool.exe', 'application/octet-stream')]); await sleep(60); V.rule = null; g.open(); await fsIdle(); await sleep(80);
    var under = function () { var x = Array.prototype.filter.call(box().children, function (c) { return c.classList.contains('journal-rownote-status'); }); return x.map(function (c) { return c.getAttribute('data-kind') + ' ' + c.textContent; }).join('|'); };
    s = [under(), !!ta()]; clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(120); s.push(under(), !!ta(), st());
    rec('FT-sh-the-last-word-goes', /^error .*tool\.exe/.test(s[0]) && s[1] === false && s[2] === '' && s[3] === true && s[4] === '- ', JSON.stringify(s)); await fsClose();
  };
  // ---- the x, for a reader who is no editor (ed=0) ----
  S.fsx = async function () {
    var V = fsServer(), k = fsKey(3), k2 = fsKey(4), it, x, n0 = window.__confirms.length, s;
    var root = V.put(k, 'my thread'); V.put(k, 'here', { PARENT_ID: root.ID, CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', ATTACH_NAME: 'theirs.pdf', ATTACH_SIZE: 10 });
    var pub = V.put(k2, 'a public note'); V.put(k2, 'hidden', { PARENT_ID: pub.ID, CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', IS_PRIVATE: 1 }); var mine = V.put(k2, 'my reply', { PARENT_ID: pub.ID });
    await fsReload(); await openCard(k);
    x = card().querySelector('.journal-rownote-item[data-note-id="' + root.ID + '"] .journal-rownote-del');
    rec('FS-x-grey', !!x && x.getAttribute('aria-disabled') === 'true' && /only the report's owner or editors can delete it/.test(x.getAttribute('title')), x && x.outerHTML);
    clickEl(x); await sleep(100);
    rec('FS-x-says', /only the report's owner or editors can delete it/.test(fsStat()) && window.__confirms.length === n0 && !V.log.length, JSON.stringify([fsStat(), window.__confirms.length - n0, V.log.length]));
    var host = document.createElement('div'); document.body.appendChild(host); host.innerHTML = window.Penumbra.journalInlineNotes.html(k, 'Notes');
    it = host.querySelector('.journal-rownote-del'); rec('FS-x-inline', !!it && it.getAttribute('aria-disabled') === 'true', it && it.outerHTML); host.remove();
    await fsClose(); await openCard(k2);
    x = card().querySelector('.journal-rownote-item[data-note-id="' + mine.ID + '"] .journal-rownote-del');
    rec('FS-x-own', !!x && !x.hasAttribute('aria-disabled') && x.getAttribute('title') === 'Delete note', x && x.outerHTML);
    clickEl(x); await sleep(300); s = window.__confirms[window.__confirms.length - 1] || '';
    rec('FS-x-priv', s === 'Delete this private note? No copy of its text is kept in the audit log.' && !V.find(mine.ID), 'a thread private through another of its notes: ' + JSON.stringify(s));
    await fsClose();
    // Make private: deleted files nobody can restore any more; the note deleted meanwhile
    var k3 = fsKey(5), a = V.put(k3, 'with files once'); V.hidden = 2; await fsReload(); await openCard(k3);
    clickEl(card().querySelector('.journal-rownote-priv-btn')); await sleep(400);
    rec('FS-hidden', /Made private: only you can see this thread now\. 2 deleted files of this thread can no longer be restored\.$/.test(fsStat()), JSON.stringify(fsStat()));
    V.drop(function (n) { return n.ID === a.ID; });
    clickEl(card().querySelector('.journal-rownote-priv-btn')); await sleep(400);
    rec('FS-priv-gone', /This note has been deleted/.test(fsStat()) && !card().querySelector('.journal-rownote-item'), JSON.stringify([fsStat(), card().querySelectorAll('.journal-rownote-item').length]));
    await fsClose();
  };
  // ---- a file's own data in what the card compares; the clear's questions ----
  S.fswipe = async function () {
    var V = fsServer(), k = fsKey(3), n0 = window.__confirms.length, q;
    var n = V.put(k, 'x', { ATTACH_NAME: 'a.pdf', ATTACH_SIZE: 10, ATTACH_SHA256: 'aa' }); V.put(k, 'y', { ATTACH_NAME: 'b.pdf', ATTACH_SIZE: 10 }); await fsReload(); await openCard(k); await sleep(300);
    n.ATTACH_SIZE = 5000; n.ATTACH_SHA256 = 'bb'; await fsClose(); await openCard(k); await until(function () { return /4\.9 KB/.test(card().textContent); }, 3000);
    rec('FS-sig', /4\.9 KB/.test(card().querySelector('.journal-rownote-list').textContent), 'a new version under the same name is a change: ' + JSON.stringify(card().querySelector('.journal-rownote-list').textContent));
    await fsClose();
    window.Penumbra.journalPublishGate(function () { }, function () { }, { status: 'success', total: 2, never_on: true }, false); await sleep(100);
    q = window.__confirms.slice(n0)[1] || '';
    rec('FS-wipe-words', /Files go too \(this page knows of 2 on the notes\)/.test(q) && /in this report's Deleted files are deleted for good at once/.test(q) && /Only a file on hold or within its keep period stays in Deleted files, for administrators only\./.test(q) && /No copy of the notes is kept/.test(q), JSON.stringify(q));
  };

  // ===== the Shared note =====
  function fsBox() { return box(); }
  function fsSt() { var b = box(), s = b && b.querySelector('.pnb-sharednote-status'); return s ? s.textContent : null; }
  function fsSay() { var b = box(), s = b && b.querySelector(':scope > .journal-rownote-status'); return s ? s.textContent : null; }
  function fsShown() { var t = box() && box().querySelector('.pnb-sharednote-text'); return t ? t.textContent : null; }
  function fsSave() { clickEl(box().querySelector('.pnb-sharednote-save')); }
  function fsPick(files) { pick(box().querySelector('.pnb-sharednote-files'), files); }
  async function fsEdit(k) { if (!card() || card().getAttribute('data-pvn-key') !== k) { await fsClose(); await openCard(k); } if (!ta()) { clickEl(box().querySelector('.pnb-sharednote-editbtn')); await sleep(80); } return val(ta()); }
  async function fsIdle() { await until(function () { return !box() || !box()._snSaving; }, 8000); await sleep(200); }
  function fsFiles(g) { return function (a, b) { return (a === 'add' && b.attachment) ? { gate: g } : null; }; }
  // while it saves: what is typed, picked and taken out
  S.fssend = async function () {
    var V = fsServer(), k = fsKey(3), g, ps, lv = [];
    V.put(k, 'phone: 1', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload();
    await fsEdit(k); fsPick([mkFile('A.pdf')]); await sleep(40); g = V.gate(); V.rule = fsFiles(g); fsSave(); await sleep(80);
    setVal(ta(), 'phone: 1\nfloor 2'); fsPick([mkFile('B.pdf')]); await sleep(40); g.open(); await fsIdle();
    rec('FS-sh-added', !!ta() && val(ta()) === 'phone: 1\nfloor 2' && JSON.stringify(staged()) === '["B.pdf"]' && fsSt() === 'The file is saved. What you added since is not: Save again.', 'typed and picked while a file went: ' + JSON.stringify([ta() && val(ta()), staged(), fsSt()]));
    V.rule = null; fsSave(); await fsIdle();
    rec('FS-sh-next', !ta() && V.on(k) === '["phone: 1\\nfloor 2|","|A.pdf","|B.pdf"]', 'the next Save takes them: ' + V.on(k));

    k = fsKey(4); await fsEdit(k); setVal(ta(), 'first'); g = V.gate(); V.rule = fsHold(g); lv.push(fsLeave()); fsSave(); await sleep(80); setVal(ta(), 'first\nmail: x'); lv.push(fsLeave()); g.open(); await fsIdle(); lv.push(fsLeave());
    var stay = [!!ta() && val(ta()), fsSt()]; V.rule = null; fsSave(); await fsIdle();
    rec('FS-sh-typed', stay[0] === 'first\nmail: x' && /What you added since is not/.test(stay[1]) && !ta() && V.on(k) === '["first\\nmail: x|"]', 'typed while a first text is saved: it stays, and the next Save finds the note: ' + JSON.stringify(stay) + ' ' + V.on(k));

    k = fsKey(5); V.put(k, 'n'); await fsReload(); await fsEdit(k); fsPick([mkFile('A.pdf'), mkFile('B.pdf'), mkFile('C.pdf')]); await sleep(40); g = V.gate(); V.rule = fsFiles(g); fsSave(); await sleep(80);
    clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="0"]')); await sleep(30);
    rec('FS-sh-now', staged().length === 3 && /"A\.pdf" is being sent already/.test(fsSt()), 'the one being sent stays: ' + JSON.stringify([staged(), fsSt()]));
    clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="2"]')); await sleep(30); g.open(); await fsIdle();
    rec('FS-sh-unpick', V.on(k) === '["n|","|A.pdf","|B.pdf"]' && !ta(), 'one taken out before its turn is not sent: ' + V.on(k));
    await fsClose();

    // a first note whose file is refused, its text then changed
    k = fsKey(6); V.rule = function (a, b) { return (a === 'add' && b.attachment) ? { status: 415, body: { message: 'No.' } } : null; };
    await fsEdit(k); setVal(ta(), 'one'); fsPick([mkFile('x.pdf')]); await sleep(40); fsSave(); await fsIdle(); var st1 = fsSt();
    V.rule = null; clickEl(box().querySelector('.pnb-sharednote-unpick')); setVal(ta(), 'one, changed'); fsSave(); await fsIdle(); ps = V.sent('edit').pop() || {};
    rec('FS-sh-id', /^Your text is saved\. "x\.pdf": No\./.test(st1) && V.on(k) === '["one, changed|"]' && !!ps.note_id && !ta(), JSON.stringify([st1, ps.note_id, V.on(k)]));
    await fsClose();
    // ...and deleted meanwhile, its id never learnt here: a first note again
    k = fsKey(7); g = V.gate(); V.rule = fsHold(g); await fsEdit(k); setVal(ta(), 'one'); fsSave(); await sleep(80); setVal(ta(), 'one more'); g.open(); await fsIdle(); V.rule = null;
    V.notes[k] = []; fsSave(); await fsIdle();
    rec('FS-sh-gone', V.on(k) === '["one more|"]' && !ta(), V.on(k) + ' ' + JSON.stringify(fsSt()));
    await fsClose();

    // the text in, the file refused: the card shows the text as saved, and after Cancel
    k = fsKey(8); V.put(k, 'OLD', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload(); g = V.gate(); V.rule = function (a, b) { return (a === 'add' && b.attachment) ? { gate: g, status: 415, body: { message: 'No.' } } : null; };
    await fsEdit(k); setVal(ta(), 'NEW'); fsPick([mkFile('x.pdf')]); await sleep(40); fsSave(); await sleep(400);
    g.open(); await fsIdle(); var a1 = fsShown(); clickEl(box().querySelector('.pnb-sharednote-cancel')); await sleep(100);
    rec('FS-sh-paint', a1 === 'NEW' && fsShown() === 'NEW', JSON.stringify([a1, fsShown()]));
    await fsClose();

    // the first file is the note: the row's values and its own name go with it
    k = fsKey(9); V.rule = null; await fsEdit(k); fsPick([mkFile('a "b".pdf'), mkFile('c.pdf')]); await sleep(40); fsSave(); await fsIdle();
    ps = V.sent('add').slice(-2);
    rec('FS-sh-snap', !!ps[0].row_snapshot && JSON.parse(ps[0].row_snapshot)['TITLE'] !== undefined && ps[0].file_name === 'a "b".pdf' && !ps[1].row_snapshot && ps[1].file_name === 'c.pdf', JSON.stringify([ps[0].row_snapshot, ps[0].file_name, ps[1].row_snapshot]));
    await fsClose();
    // refused before it is sent
    k = fsKey(10); await fsEdit(k); fsPick([new File([], 'nothing.pdf', { type: 'application/pdf' })]); await sleep(40);
    rec('FS-sh-empty', !staged().length && fsSt() === '"nothing.pdf" is empty.', JSON.stringify([staged(), fsSt()]));
    await fsClose();
    // changed on this computer since it was picked: not sent, and Save again is not offered for it - it is for one that only failed
    var ab = Blob.prototype.arrayBuffer, GONE = 'The file was changed, moved or deleted on this computer since it was picked: pick it again.', left = 9, n1 = V.sent('add').length, c1, c2, c3;
    Blob.prototype.arrayBuffer = function () { return left-- > 0 ? Promise.reject(new DOMException('gone', 'NotReadableError')) : ab.apply(this, arguments); };
    k = fsKey(11); await fsEdit(k); fsPick([mkFile('old.pdf')]); await sleep(40); fsSave(); await fsIdle(); c1 = [staged().join(), fsSt()];
    fsPick([mkFile('b.pdf')]); await sleep(40); fsSave(); await fsIdle(); c2 = [staged().join(), fsSt()]; n1 = V.sent('add').length - n1;
    left = 1; V.rule = function (a) { return a === 'add' ? { status: 500, body: { status: 'error', message: 'Busy.' } } : null; }; fsSave(); await fsIdle(); c3 = [staged().join(), fsSt()]; Blob.prototype.arrayBuffer = ab; V.rule = null;
    rec('FS-sh-changed', !n1 && c1[0] === 'old.pdf' && c1[1] === '"old.pdf": ' + GONE + ' Take it out of the note first.' && c2[0] === 'old.pdf,b.pdf' && c2[1] === '"old.pdf": ' + GONE.slice(0, -1) + '; "b.pdf": ' + GONE + ' Take them out of the note first.', JSON.stringify([n1, c1, c2]));
    // leaving the page while the text alone is on its way asks; not before, nor after any of the ends above
    lv.push(fsLeave()); rec('FS-sh-leave', lv.join() === 'false,true,false,false', lv.join());
    rec('FS-sh-changed-mix', c3[0] === 'old.pdf,b.pdf' && c3[1].indexOf('"old.pdf": ' + GONE.slice(0, -1) + '; "b.pdf": ') === 0 && / Save again to retry, or take it out\.$/.test(c3[1]), JSON.stringify(c3));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose();
  };
  // a save that fails, or gets no answer, with its card closed or open again
  S.fslost = async function () {
    var V = fsServer(), k = fsKey(3), g, s;
    async function begin(i, text, files, rule) {
      k = fsKey(i); V.rule = null; V.put(k, 'base', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload();
      await fsEdit(k); if (text) setVal(ta(), text); if (files) { fsPick(files); await sleep(40); }
      g = V.gate(); V.rule = rule ? rule(g) : fsFail(g); fsSave(); await sleep(80);
    }
    await begin(3, 'base\nmine', [mkFile('f.pdf')]); await fsClose(); g.open(); await sleep(400); s = await fsEdit(k);
    rec('FS-sh-lost', s === 'base\nmine' && JSON.stringify(staged()) === '["f.pdf"]' && /Your text and the file are kept/.test(fsToast()), JSON.stringify([s, staged(), fsToast()]));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose();
    await begin(4, 'base\nmine', [mkFile('f.pdf')]); await fsClose(); await fsEdit(k); g.open(); await sleep(400);
    rec('FS-sh-lost-open', val(ta()) === 'base\nmine' && JSON.stringify(staged()) === '["f.pdf"]' && /back in this box/.test(fsSt()), 'the box open on the row takes it: ' + JSON.stringify([val(ta()), staged(), fsSt()]));
    V.rule = null; fsSave(); await fsIdle(); rec('FS-sh-lost-saves', V.on(k) === '["base\\nmine|","|f.pdf"]', V.on(k));
    await begin(5, 'base\nmine', null); setVal(ta(), 'base\nmine\nand more'); await fsClose(); g.open(); await sleep(400); s = await fsEdit(k);
    rec('FS-sh-lost-more', s === 'base\nmine\nand more', 'typed on before the card closed: once, not twice: ' + JSON.stringify(s));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose();
    // somebody saved first, with the card closed: asked at the next Save, not written over
    await begin(6, 'base\nmine', null, fsHold); V.notes[k][0].NOTE_TEXT = 'theirs'; await fsClose(); g.open(); await sleep(400); V.rule = null; s = await fsEdit(k); fsSave(); await fsIdle();
    rec('FS-sh-lost-conflict', s === 'base\nmine' && /^Changed by Pat Doe/.test(fsSt()) && V.on(k) === '["theirs|"]', JSON.stringify([s, fsSt(), V.on(k)]));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose();
    // typed on while a text is saved, the card closed: the draft starts from the text that is in
    await begin(7, 'base\nmine', null, fsHold); setVal(ta(), 'base\nmine\nlater'); await fsClose(); g.open(); await sleep(400); V.rule = null; s = await fsEdit(k); fsSave(); await fsIdle();
    rec('FS-sh-draft-base', s === 'base\nmine\nlater' && !ta() && V.on(k) === '["base\\nmine\\nlater|"]', JSON.stringify([s, fsSt(), V.on(k)]));
    await fsClose();
    // only a file picked, the card closed: the file waits, the text is the row's own as it is by then
    k = fsKey(10); V.rule = null; V.put(k, 'base'); await fsReload(); await fsEdit(k); fsPick([mkFile('f.pdf')]); await sleep(40); await fsClose(); V.notes[k][0].NOTE_TEXT = 'theirs'; await fsReload(); s = await fsEdit(k);
    rec('FS-sh-draft-file', s === 'theirs' && JSON.stringify(staged()) === '["f.pdf"]', JSON.stringify([s, staged()]));
    clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose();
    // no answer
    await begin(8, 'base\nmine', [mkFile('f.pdf'), mkFile('g.pdf', '', 20)], function () { return function (a) { return (a === 'add' || a === 'edit') ? { drop: true, saved: true } : null; }; });
    await until(function () { return !box()._snSaving; }, 15000); await sleep(200);
    rec('FS-sh-noans', !ta() && V.on(k) === '["base\\nmine|","|f.pdf","|g.pdf"]' && V.sent('add').filter(function (b) { return b.row_key === k; }).length === 2, 'saved without an answer: found, nothing sent twice: ' + V.on(k) + ' ' + JSON.stringify(fsSay()));
    await fsClose();
    await begin(9, null, [mkFile('f.pdf')], function () { return function (a) { return a === 'add' ? { drop: true } : null; }; });
    await until(function () { return !box()._snSaving; }, 8000); await sleep(200);
    rec('FS-sh-noans-not', !!ta() && JSON.stringify(staged()) === '["f.pdf"]' && /"f\.pdf": No answer came back and the file is not on the row/.test(fsSt()), JSON.stringify([staged(), fsSt()]));
    await fsClose();
  };
  // the x of a file (an editor), its replies, and the note that goes with its last file; a long name
  S.fsdel = async function () {
    var V = fsServer(), k = fsKey(3), f, q, p, n0;
    f = V.put(k, '', { ATTACH_NAME: 'Survey.pdf', ATTACH_SIZE: 10, CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' });
    V.put(k, 'read it', { PARENT_ID: f.ID, CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Roe' }); V.put(k, 'signed', { PARENT_ID: f.ID, CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Roe', ATTACH_NAME: 'Signed.pdf', ATTACH_SIZE: 10 });
    var root = V.put(k, 'contact'); V.put(k, '', { PARENT_ID: root.ID, ATTACH_NAME: 'plain.pdf', ATTACH_SIZE: 10 }); await fsReload(); await openCard(k);
    function x(id) { return box().querySelector('.pnb-sharednote-file[data-note-id="' + id + '"] .pnb-sharednote-filedel'); }
    clickEl(x(f.ID)); await sleep(400); q = window.__confirms[window.__confirms.length - 1]; p = V.sent('delete').pop() || {};
    rec('FS-sh-del-replies', /^The note with "Survey\.pdf" has 2 replies, /.test(q) && /Delete this note and its 2 replies \(all written by other people\)\? The whole thread is deleted\./.test(q) && JSON.stringify((p.reply_ids || []).map(String)) === JSON.stringify([String(+f.ID + 1), String(+f.ID + 2)]), JSON.stringify([q, p]));
    var pl = V.notes[k].filter(function (n) { return n.ATTACH_NAME === 'plain.pdf'; })[0]; await until(function () { return !x(f.ID); }, 3000);
    clickEl(x(pl.ID)); await sleep(400); q = window.__confirms[window.__confirms.length - 1]; p = V.sent('delete').pop() || {};
    rec('FS-sh-del-plain', /^Remove "plain\.pdf" from this row\?/.test(q) && Array.isArray(p.reply_ids) && !p.reply_ids.length, JSON.stringify([q, p]));
    await fsClose();
    // the row's note (no text) goes with its last file: an edit open on it starts as a first note
    k = fsKey(4); root = V.put(k, ''); f = V.put(k, '', { PARENT_ID: root.ID, ATTACH_NAME: 'last.pdf', ATTACH_SIZE: 10 }); V.also = [root.ID]; await fsReload(); await fsEdit(k); setVal(ta(), 'typed');
    clickEl(x(f.ID)); await sleep(400); n0 = V.sent('add').length; fsSave(); await fsIdle();
    rec('FS-sh-del-also', V.sent('add').length === n0 + 1 && V.on(k) === '["typed|"]', V.on(k) + ' ' + JSON.stringify(fsSt()));
    await fsClose(); V.also = null;
    // a long name: its x stays inside the card
    k = fsKey(5); root = V.put(k, 'long'); f = V.put(k, '', { PARENT_ID: root.ID, ATTACH_NAME: new Array(16).join('a long name ') + '.pdf', ATTACH_MIME: 'application/pdf', ATTACH_SIZE: 10 }); await fsReload(); await openCard(k); card().style.width = '420px'; await sleep(100);
    var l = box().querySelector('.journal-rownote-list'), rl = l.getBoundingClientRect(), rx = x(f.ID).getBoundingClientRect();
    rec('FS-sh-long', rx.right <= rl.right + 1 && rx.width > 4 && l.scrollWidth <= l.clientWidth + 1, 'x ends ' + Math.round(rx.right) + ', list ends ' + Math.round(rl.right) + ', scrolls ' + l.scrollWidth + '/' + l.clientWidth);
    await fsClose();
  };
  S.fsdelx = async function () {
    var V = fsServer(), k = fsKey(3), f, x, n0 = window.__confirms.length;
    f = V.put(k, '', { ATTACH_NAME: 'mine.pdf', ATTACH_SIZE: 10 }); V.put(k, 'read it', { PARENT_ID: f.ID, CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); V.put(k, 'contact'); await fsReload(); await openCard(k);
    x = box().querySelector('.pnb-sharednote-file[data-note-id="' + f.ID + '"] .pnb-sharednote-filedel');
    clickEl(x); await sleep(100);
    rec('FS-sh-x-grey', !!x && x.getAttribute('aria-disabled') === 'true' && /only the report's owner or editors can remove it/.test(x.getAttribute('title')) && /only the report's owner or editors can remove it/.test(fsSay()) && window.__confirms.length === n0 && !V.log.length, JSON.stringify([x && x.outerHTML, fsSay(), window.__confirms.length - n0]));
    await fsClose();
  };

  // ---- a card closed and opened again while what it sent is on its way, and then it fails: no text twice, none lost, and what was posted is no draft ----
  async function fsEditOf(n) { clickEl(card().querySelector('.journal-rownote-item[data-note-id="' + n.ID + '"] .journal-rownote-edit-btn')); await sleep(60); }
  async function fsUnedit() { clickEl(card().querySelector('.journal-rownote-edit-cancel')); await sleep(60); }
  S.fsagain = async function () {
    var V = fsServer(), g, k, n, s;
    // a draft on the row, one of its notes edited and saved, and the save is on its way
    async function begin(i, more) {
      k = fsKey(i); V.rule = null; n = V.put(k, 'as it was', more); await fsReload();
      await openCard(k); setVal(fsIn(), 'foo'); await fsEditOf(n); setVal(fsIn(), 'edited'); g = V.gate(); V.rule = fsFail(g); fsPost(); await sleep(60);
    }
    await begin(3); s = [await fsAgain(k)]; setVal(fsIn(), 'foo bar'); g.open(); await sleep(400); s.push(fsText(), await fsAgain(k)); await fsUnedit(); s.push(fsText());
    rec('FS-again-edit', JSON.stringify(s) === '["foo","foo bar","edited","foo bar"]' && /Your edit is kept: close the row's notes and open them again, and the card opens on it/.test(fsToast()), 'the draft, added to since: once: ' + JSON.stringify(s.concat(fsToast())));
    setVal(fsIn(), ''); await fsClose();
    await begin(4); await fsAgain(k); setVal(fsIn(), 'foo bar'); g.open(); await sleep(400); V.rule = null; fsPost(); await sleep(400); s = [V.on(k), await fsAgain(k)]; await fsUnedit(); s.push(fsText());
    rec('FS-again-edit-posted', JSON.stringify(s) === JSON.stringify(['["as it was|","foo bar|"]', 'edited', '']), 'what was posted meanwhile is no draft: ' + JSON.stringify(s));
    await fsClose();
    // its note is gone when the card opens on the edit
    await begin(5, { IS_PRIVATE: 1 }); await fsClose(); g.open(); await sleep(400); V.notes[k] = []; await fsReload(); await openCard(k); s = [fsText(), fsPriv(), fsStat()]; s.push(await fsAgain(k));
    rec('FS-again-edit-gone', s[0] === 'edited\nfoo' && s[1] && /the note is no longer here/.test(s[2]) && s[3] === 'edited\nfoo', 'above the row\'s draft, and private as the note was: ' + JSON.stringify(s));
    setVal(fsIn(), ''); await fsClose();
    // a post, more typed behind it, and the card opened again is editing a note as the post fails
    async function behind(i) {
      k = fsKey(i); V.rule = null; n = V.put(k, 'as it was'); await fsReload(); await openCard(k); setVal(fsIn(), 'one'); g = V.gate(); V.rule = fsFail(g); fsPost(); await sleep(60); setVal(fsIn(), 'two');
      await fsAgain(k); await fsEditOf(n); g.open(); await sleep(400); var t = fsToast(); await fsUnedit(); return t;
    }
    s = [await behind(6), fsText(), await fsAgain(k)];
    rec('FS-again-post-editing', s[1] === 'two' && s[2] === 'one\ntwo' && /kept as a draft: close the row's notes and open them again to post it again/.test(s[0]), JSON.stringify(s));
    setVal(fsIn(), ''); await fsClose();
    await behind(7); V.rule = null; fsPost(); await sleep(400); s = [V.on(k), await fsAgain(k)];
    rec('FS-again-post-posted', JSON.stringify(s) === JSON.stringify(['["as it was|","two|"]', 'one']), 'only what failed is left: ' + JSON.stringify(s));
    setVal(fsIn(), ''); await fsClose();
  };
  // ---- two boxes of one row (the card's and its details window's), both opened on the row's draft ----
  S.fsagaintwo = async function () {
    var V = fsServer(), I = window.Penumbra.journalInlineNotes, h = [], a, b, g, k, s;
    function inp(p) { return p.querySelector('.journal-rownote-input'); }
    async function two(i) {
      k = fsKey(i); V.rule = null; h.forEach(function (x) { x.remove(); });
      h = [0, 1].map(function () { var x = document.createElement('div'); document.body.appendChild(x); x.innerHTML = I.html(k, 'Notes'); return x; });
      a = h[0].firstElementChild; b = h[1].firstElementChild; I.compose(a); await sleep(40); setVal(inp(a), 'foo'); I.close(a, true); await sleep(20); I.compose(a); I.compose(b); await sleep(40);
      return val(inp(a)) + '|' + val(inp(b));
    }
    async function left() { I.compose(a); await sleep(40); return val(inp(a)); }
    await fsReload();
    s = [await two(3)]; setVal(inp(b), 'foo bar'); I.close(b, true); I.close(a, true); s.push(await left());
    rec('FS-two-boxes', JSON.stringify(s) === '["foo|foo","foo bar"]', 'one added to, the other closed after it: ' + JSON.stringify(s));
    s = [await two(4)]; setVal(inp(b), 'foo bar'); I.close(a, true); I.close(b, true); s.push(await left());
    rec('FS-two-boxes-first', JSON.stringify(s) === '["foo|foo","foo bar"]', '...and closed before it: ' + JSON.stringify(s));
    await two(5); clickEl(b.querySelector('.journal-rownote-post')); await sleep(400); I.close(a, true); s = [V.on(k), await left()];
    rec('FS-two-boxes-posted', JSON.stringify(s) === JSON.stringify(['["foo|"]', '']), 'posted from one, no draft in the other: ' + JSON.stringify(s));
    await two(6); g = V.gate(); V.rule = fsFail(g); clickEl(b.querySelector('.journal-rownote-post')); await sleep(60); I.close(b); g.open(); await sleep(400); s = [val(inp(a))]; I.close(a, true); s.push(await left());
    rec('FS-two-boxes-failed', JSON.stringify(s) === '["foo","foo"]', 'not posted after all: the other box has it, and keeps it: ' + JSON.stringify(s));
    h.forEach(function (x) { x.remove(); });
  };
  // ---- a failed private text and the reply that is open: only what was written for that thread goes under it ----
  S.fsagainpriv = async function () {
    var V = fsServer(), g, k, n, s, p;
    function banner() { var b = card().querySelector('.journal-rownote-reply-banner'); return !!b && /Replying to/.test(b.textContent); }
    async function reply(t) { clickEl(card().querySelector('.journal-rownote-item[data-note-id="' + n.ID + '"] .journal-rownote-reply-btn')); await sleep(60); setVal(fsIn(), t); }
    async function begin(i) { k = fsKey(i); V.rule = null; n = V.put(k, 'between us', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe', IS_PRIVATE: 1, MENTIONS: 'kim' }); await fsReload(); await openCard(k); g = V.gate(); }
    async function posted() { V.rule = null; fsPost(); await sleep(400); p = V.sent('add').pop(); await fsClose(); return [p.note_text, p.parent_id ? 'reply' : 'new', String(p['private'] || '')]; }
    await begin(3); setVal(fsIn(), 'only for me'); card().querySelector('.journal-rownote-private').checked = true; V.rule = fsFail(g); fsPost(); await sleep(60);
    await fsAgain(k); await reply('thanks'); g.open(); await sleep(400); s = [banner(), fsPriv(), fsStat()]; s.push(await posted());
    rec('FS-priv-reply', !s[0] && s[1] && /not a reply any more: Post adds it as a new note, with Private ticked\./.test(s[2]) && JSON.stringify(s[3]) === '["only for me\\nthanks","new","1"]', 'my own private note and a reply to somebody\'s private thread: ' + JSON.stringify(s));
    await begin(4); await reply('first'); V.rule = fsFail(g); fsPost(); await sleep(60); await fsAgain(k); await reply('second'); g.open(); await sleep(400); s = [banner(), fsStat()]; s.push(await posted());
    rec('FS-priv-reply-same', s[0] && !/any more/.test(s[1]) && JSON.stringify(s[2]) === '["first\\nsecond","reply",""]', 'both for one thread: still a reply to it: ' + JSON.stringify(s));
    // written behind a private reply, the card closed and opened again
    async function behind(i, more) { await begin(i); await reply('first'); V.rule = fsFail(g); fsPost(); await sleep(60); setVal(fsIn(), 'second'); await fsAgain(k); if (more) setVal(fsIn(), more); g.open(); await sleep(400); return [banner(), fsPriv(), fsStat()].concat([await posted()]); }
    s = await behind(5);
    rec('FS-priv-reply-behind', s[0] && JSON.stringify(s[3]) === '["first\\nsecond","reply",""]', 'as it was left: a reply to that thread: ' + JSON.stringify(s));
    s = await behind(6, 'second, and a word for me');
    rec('FS-priv-reply-added', !s[0] && s[1] && /any more/.test(s[2]) && JSON.stringify(s[3]) === '["first\\nsecond, and a word for me","new","1"]', 'added to with no reply open: ' + JSON.stringify(s));
  };
  // ---- the reader types on as the text comes back above it ----
  function fsCaret(el, top) { el.focus(); var r = document.createRange(); r.selectNodeContents(el); r.collapse(!!top); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  function fsType(t) { document.execCommand('insertText', false, t); }
  S.fscaret = async function () {
    var V = fsServer(), g, k, s;
    async function back(i, typed, top) {
      k = fsKey(i); await openCard(k); setVal(fsIn(), 'one'); g = V.gate(); V.rule = fsFail(g); fsPost(); await sleep(60); await fsAgain(k); await sleep(120);
      fsCaret(fsIn()); if (typed) fsType(typed); if (top) fsCaret(fsIn(), true); g.open(); await sleep(400);
    }
    await fsReload();
    await back(3, 'call them on Mon'); s = [fsText()]; fsType('day at 9'); s.push(fsText());
    rec('FS-caret', JSON.stringify(s) === '["one\\ncall them on Mon","one\\ncall them on Monday at 9"]', JSON.stringify(s));
    setVal(fsIn(), ''); await fsClose();
    await back(4, 'call them', true); fsType('please ');
    rec('FS-caret-top', /^one\nplease\s+call them$/.test(fsText()), 'before the first word typed, not above the text that came back: ' + JSON.stringify(fsText()));
    setVal(fsIn(), ''); await fsClose();
    await back(5, ''); fsType(' more');
    rec('FS-caret-empty', /^one\s+more$/.test(fsText()), 'nothing typed yet: behind it: ' + JSON.stringify(fsText()));
    setVal(fsIn(), ''); await fsClose();
  };
  // ---- the Shared note: typed on while it saves, the card closed and opened again on that draft ----
  S.fsagainsh = async function () {
    var V = fsServer(), k, g, s;
    async function begin(i, base, text, rule) {
      k = fsKey(i); V.rule = null; if (base) V.put(k, base, { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload();
      await fsEdit(k); setVal(ta(), text); g = V.gate(); V.rule = rule(g); fsSave(); await sleep(80); setVal(ta(), text + '\nmore'); await fsClose(); return await fsEdit(k);
    }
    async function out() { if (ta()) clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose(); }
    await begin(3, 'base', 'base\nmine', fsHold); fsSave(); await sleep(80); s = [fsSt(), V.sent('edit').length]; g.open(); await sleep(400);
    rec('FS-sh-own-wait', /^Your save before this one is still on its way/.test(s[0]) && s[1] === 1, 'Save before the first one is through: ' + JSON.stringify(s));
    V.rule = null; if (ta()) { fsSave(); await sleep(80); await fsIdle(); }
    rec('FS-sh-own-text', !ta() && V.on(k) === '["base\\nmine\\nmore|"]', 'nobody else wrote, so nobody else\'s change: ' + JSON.stringify([fsSt(), V.on(k)]));
    await out();
    await begin(4, '', 'mine', fsHold); g.open(); await sleep(400); V.rule = null; fsSave(); await sleep(80); await fsIdle();
    rec('FS-sh-own-first', !ta() && V.on(k) === '["mine\\nmore|"]', '...the row\'s first note: ' + JSON.stringify([fsSt(), V.on(k)]));
    await out();
    s = [await begin(5, 'base', 'base\nmine', fsFail)]; g.open(); await sleep(400); s.push(val(ta()), fsSt());
    rec('FS-sh-twice', s[1] === 'base\nmine\nmore' && /back in this box/.test(s[2]), 'the save fails: the text once: ' + JSON.stringify(s));
    await out();
    await begin(6, 'base', 'base\nmine', fsFail); await fsClose(); g.open(); await sleep(400); s = await fsEdit(k);
    rec('FS-sh-twice-closed', s === 'base\nmine\nmore', '...with the card closed a second time: ' + JSON.stringify(s));
    await out();
    // the caret, as the text comes back above what is typed
    k = fsKey(7); V.rule = null; V.put(k, 'base', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); await fsReload(); await fsEdit(k); setVal(ta(), 'base\nmine'); g = V.gate(); V.rule = fsFail(g); fsSave(); await sleep(80);
    await fsClose(); await fsEdit(k); await sleep(120); fsCaret(ta()); fsType(', call Mon'); g.open(); await sleep(400); fsType('day at 9');
    rec('FS-sh-caret', val(ta()) === 'base\nmine\nbase, call Monday at 9', JSON.stringify(val(ta())));
    await out();
    // every file taken out before its turn: nothing was sent, and nothing is said to be saved
    k = fsKey(8); V.rule = null; await fsEdit(k); setVal(ta(), ''); fsPick([mkFile('A.pdf'), mkFile('B.pdf')]); await sleep(40);
    var held = V.gate(), old = window.__FS; window.__FS = function (u, o) { var r = old(u, o); if (/action=row_notes_one/.test(u) && r) r.gate = held.p; return r; };
    fsSave(); await sleep(80); ['1', '0'].forEach(function (i) { clickEl(box().querySelector('.pnb-sharednote-unpick[data-i="' + i + '"]')); }); await sleep(40); setVal(ta(), 'typed'); held.open(); await fsIdle(); window.__FS = old;
    s = [fsSt(), V.on(k), val(ta())];
    rec('FS-sh-none', /^Nothing was sent, as the files were taken out\. Save again/.test(s[0]) && s[1] === '[]' && s[2] === 'typed', JSON.stringify(s));
    await out();
  };
  // ---- no answer, and the note is not what was sent: the words say what is there ----
  S.fswords = async function () {
    var V = fsServer(), k, s;
    async function lost(i, base, text, then) {
      k = fsKey(i); V.rule = null; base.forEach(function (t) { V.put(k, t, { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); }); await fsReload(); await fsEdit(k); setVal(ta(), text);
      V.rule = function (a) { return (a === 'edit' || a === 'add') ? { drop: true } : null; }; fsSave(); await sleep(300); then(V.notes[k] || []); await until(function () { return !ta() || /came back and|may have been/.test(fsSt()); }, 6000); await sleep(200);
      var r = ta() ? fsSt() : 'closed'; V.rule = null; if (ta()) clickEl(box().querySelector('.pnb-sharednote-cancel')); await fsClose(); return r;
    }
    function said(what) { return 'No answer came back and the ' + what + '. Look again in a moment before you try again.'; }
    s = await lost(3, ['base'], 'base\nmine', function () { });
    rec('FS-sh-words-same', s === said('row\'s note is as it was'), JSON.stringify(s));
    s = await lost(4, ['base'], 'base\nmine', function (l) { l[0].NOTE_TEXT = 'theirs, written meanwhile'; });
    rec('FS-sh-words-theirs', s === said('row\'s note was changed meanwhile'), JSON.stringify(s));
    s = await lost(5, ['base'], 'base\nmine', function (l) { l.pop(); });
    rec('FS-sh-words-gone', s === said('row\'s note was deleted meanwhile'), JSON.stringify(s));
    s = await lost(6, [], 'mine', function () { V.put(k, 'theirs', { CREATED_BY: 'pat', AUTHOR_NAME: 'Pat Doe' }); });
    rec('FS-sh-words-other', s === said('row has another note now'), JSON.stringify(s));
    // cleared, and that went in: an older note of the row shows in its place
    s = await lost(7, ['older', 'newer'], '', function (l) { l.pop(); });
    rec('FS-sh-words-cleared', s === 'closed', 'the note is gone, as it was asked: ' + JSON.stringify(s));
  };
  S.fswordsed = async function () {
    var V = fsServer(), k, n, s;
    async function lost(i, then) {
      k = fsKey(i); V.rule = null; n = V.put(k, 'as it was'); await fsReload(); await openCard(k); await fsEditOf(n); setVal(fsIn(), 'edited');
      V.rule = function (a) { return a === 'edit' ? { drop: true } : null; }; fsPost(); await sleep(300); then(); await until(function () { return /came back and|may have been|deleted/.test(fsStat()); }, 6000); await sleep(200); V.rule = null;
      return [fsStat(), fsText(), card().querySelector('.journal-rownote-post').textContent];
    }
    function said(what) { return JSON.stringify(['No answer came back and the note ' + what + '. Look again in a moment before you try again.', 'edited', 'Save']); }
    s = JSON.stringify(await lost(3, function () { })); await fsClose();
    rec('FS-words-edit-same', s === said('reads as it did'), s);
    s = JSON.stringify(await lost(4, function () { n.NOTE_TEXT = 'from the other tab'; })); await fsClose();
    rec('FS-words-edit-theirs', s === said('was changed meanwhile'), s);
    s = await lost(5, function () { V.notes[k] = []; }); fsPost(); await sleep(400); s.push(V.on(k)); await fsClose();
    rec('FS-words-edit-gone', /^This note has been deleted\. Your text is still here/.test(s[0]) && s[1] === 'edited' && s[2] === 'Post' && s[3] === '["edited|"]', JSON.stringify(s));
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
