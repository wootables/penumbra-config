// (2026-12-23, fsweep) The journal panel's note box and its delete button: dates typed in part, a file that is refused, a post with no answer, one
// refused because the sign-in ran out, answers that come after the panel was closed; the delete button of a thread its author may not delete.
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function line() { var $s = $('#journalStatusLine'); return $s.css('display') === 'none' ? '' : $s.attr('data-kind') + ': ' + $s.text(); }
function note(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'me', AUTHOR_NAME: '', CREATED_AT: '2026-12-20 10:00:00', NOTE_TEXT: 'note ' + id }, o || {}); }
var NOTES = [], TYPES = [{ name: 'Cert', group: 'HR', months: 12 }, { name: 'Badge', group: '', months: null }], ASOF = '2026-12-23 12:00:00.000000', LIST = null;
function list() { return LIST ? LIST() : { ok: { status: 'success', data: NOTES, as_of: ASOF, doc_types: TYPES, files: { kept_days: 30, deleted: 0, types: TYPES, settings: { can_edit: false, keep: null }, meta: {} } } }; }
function answers(o) { T.reply = function (rec) { return rec.action === 'list' ? list() : o[rec.action] ? (typeof o[rec.action] === 'function' ? o[rec.action](rec) : o[rec.action]) : { ok: { status: 'success', data: [] } }; }; }
function sent(act) { return T.ajax.filter(function (r) { return r.action === act; }); }
function write(t) { var e = document.getElementById('journalNoteText'); e.textContent = t; e.dispatchEvent(new Event('input', { bubbles: true })); }
function box() { return document.getElementById('journalNoteText').textContent; }
function input() { return $('#journalComposer .journal-attach-input')[0]; }
function pick(f) {
    var dt = new DataTransfer(); dt.items.add(f); input().files = dt.files;
    $('#journalComposer .journal-attach-selected').html('<span class="pill">' + f.name + '</span>' + '<span class="journal-docrow"><label><span>Type</span><select class="journal-doc-type">' + P.journalDocOptionsHtml(P.journalDocTypesGet(), null)
        + '</select></label>' + P.dayBox.html('Dated', 'journal-doc-date', '', { tip: '' }) + P.dayBox.html('Expires', 'journal-doc-exp', '', { tip: '' }) + '<span class="journal-doc-hint"></span></span>');
}
function half(el) { return typedInPart(el); }   // (daybox) days_lift.py
function picked(el) { return document.activeElement === el && !!el.value && el.selectionStart === 0 && el.selectionEnd === el.value.length; }   // the reader in it, its text selected: typing takes its place
var P = window.Penumbra, $btn = function () { return $('#journalPostBtn'); };
async function start(notes, more) {
    NOTES = notes || []; LIST = null; T.ajax = []; T.toasts = []; T.asked = []; T.rows = 0; T.delay = 5; T.shared = false; P.journalReportId = 'rpt1';
    answers(more || {}); write('');
    if (input()) input().value = '';
    $('#journalComposer .journal-attach-selected').empty(); P.journalDocTypesSet(TYPES);
    window.PenumbraJournal.open(); $('#journalLightbox').stop(true, true).css({ display: 'flex', opacity: 1 });
    await wait(700);   // the panel puts the reader in the note box 150 ms after it opens; what the check before it said is looked at again for 600 ms (ifPanelGoes)
}
function shut() { $('#journalLightbox').stop(true, true).hide(); }
async function went() {   // Post pressed, and its request on its way
    var n = T.ajax.length, off = $btn().prop('disabled'); $btn().trigger('click');
    for (var i = 0; i < 300 && !off && T.ajax.length === n && $btn().prop('disabled'); i++) { await new Blob(['x']).arrayBuffer(); await wait(1); }
}
async function post(ms) {   // a picked file is read in real time while the page's clock is a virtual one: the request is waited for first
    await went();
    await wait(ms || 40);
}
function x(id) { return $('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-delete').first(); }
async function reopen() { window.PenumbraJournal.open(); $('#journalLightbox').stop(true, true).css({ display: 'flex', opacity: 1 }); await wait(200); }
async function runPost() {
    var f = new File(['abc'], 'scan "a".pdf', { type: 'application/pdf' }), el;
    // the dates before a byte is sent
    await start(); ok('JK-composer-file-box', !!P.journalAttachAccept && /\.heic,\.heif$/.test(P.journalAttachAccept) && input().getAttribute('accept') === P.journalAttachAccept, input().getAttribute('accept'));   // (2026-12-25, jfkinds) index.php's own list has no HEIC: this browser's is put in
    await start(); write('hello'); pick(f); el = half($('#journalComposer .journal-doc-date')[0]);
    await post();
    ok('FS-post-half', !sent('add').length && /^warn: .Dated.: .2\/3. is not a date from 1900 to 2100\./.test(line()) && picked(el) && box() === 'hello', line());
    el.value = '2026-05-05'; $('#journalComposer .journal-doc-exp')[0].value = '2026-01-01';
    await post(); ok('FS-post-order', !sent('add').length && /cannot expire before its own date/.test(line()) && picked($('#journalComposer .journal-doc-exp')[0]), line());
    pick(new File(['abc'], 'macro.docm'));
    await post(); ok('FS-post-refusal', !sent('add').length && line() === 'error: “macro.docm” ' + P.journalAttachRefusal(new File(['abc'], 'macro.docm')), line());
    answers({ add: { ok: { status: 'success', 'private': 0, attachment: { note_id: 9 } } } });
    pick(f); await post();
    ok('FS-post-name', sent('add').length === 1 && sent('add')[0].body.file_name === 'scan "a".pdf' && line() === 'success: Note saved.' && box() === '', line());
    // the type is not on the list any more
    answers({ add: { fail: 400, json: { status: 'error', code: 'doc_type', field: 'doc_type', types: [{ name: 'Card', group: '', months: null }], message: 'Pick another type.' } } });
    write('typed'); pick(f); el = $('#journalComposer .journal-doc-type')[0]; el.selectedIndex = 1;   // Badge: the ungrouped first
    await post();
    el = $('#journalComposer .journal-doc-type')[0];
    ok('FS-post-types', $(el).find('option').map(function () { return $(this).text(); }).get().join('|') === 'None|Card|Badge (no longer on the list)' && $(el).find('option:selected').attr('data-name') === 'Badge'
        && document.activeElement === el && box() === 'typed' && input().files.length === 1 && /^error: Error: Pick another type\./.test(line()) && $btn().text() === 'Post Note', $(el).text() + ' ' + line());
    answers({ add: { fail: 400, json: { status: 'error', code: 'doc_type', field: 'expires_on', message: 'No such day.' } } });
    await post(); ok('FS-post-field', document.activeElement === $('#journalComposer .journal-doc-exp')[0], line());
    // its type and dates while it is on its way: off, as they were sent; those of a file picked meanwhile are free; given back when it was refused
    var offs = function () { return $('#journalComposer .journal-docrow').find('select, input').map(function () { return this.disabled ? 1 : 0; }).get().join(''); }, t;
    await start([], { add: { fail: 500, json: { status: 'error', message: 'Disk.' } } }); write('w'); pick(f); $('#journalComposer .journal-doc-exp')[0].value = '2027-01-01'; T.delay = 900;
    $btn().trigger('click'); await wait(20); t = [offs()]; await post(1000); t.push(offs(), $('#journalComposer .journal-doc-exp').day());
    ok('FS-post-locked', t.join() === '111,000,2027-01-01', t.join());
    answers({ add: { ok: { status: 'success', 'private': 0, attachment: { note_id: 9 } } } }); T.delay = 900; $btn().trigger('click'); await wait(20); pick(new File(['abcd'], 'next.pdf', { type: 'application/pdf' })); t = [offs()]; await post(1000); T.delay = 5;
    ok('FS-post-locked-next', t[0] === '000' && offs() === '000' && input().files.length === 1 && input().files[0].name === 'next.pdf', t.join() + ' ' + offs());
    // refused when the panel shows another report by then (Save as Copy): that one's types and line are left alone
    var elsewhere = async function (r) {
        await start([], { add: r }); write('typed'); pick(f); T.delay = 300; await went(); T.delay = 5;   // the answer comes after the other report is up and the reader in its box
        P.journalReportId = 'rpt2'; await reopen(); document.getElementById('journalNoteText').focus(); await wait(150);
    };
    await elsewhere({ fail: 400, json: { status: 'error', code: 'doc_type', field: 'doc_type', types: [{ name: 'Card', group: '', months: null }], message: 'Pick another type.' } });
    ok('FS-post-elsewhere', P.journalDocTypesGet().length === 2 && line() === '' && document.activeElement.id === 'journalNoteText' && box() === 'typed'
        && T.toasts.join() === 'In the report you had open before: NOT POSTED: Error: Pick another type. Your note is still in the journal box.', P.journalDocTypesGet().length + ' ' + line() + ' ' + T.toasts.join());
    await elsewhere({ fail: 0 }); ok('FS-post-elsewhere-looking', line() === '' && $btn().text() === 'Checking…', line()); await wait(2100);
}
async function runLost() {
    var f = new File(['abc'], 'a.pdf', { type: 'application/pdf' }), NOANS = { add: { fail: 0 } }, mine = { CREATED_AT: '2026-12-23 11:59:59.500000', NOTE_TEXT: 'my words' };
    // no answer, and it was saved
    await start([], NOANS); write('my words'); await post();
    ok('FS-lost-looking', /^info: No answer came back\. Looking whether/.test(line()) && $btn().prop('disabled') && $btn().text() === 'Checking…' && box() === 'my words', line());
    NOTES = [note(7, mine)];
    await post(2100);
    ok('FS-lost-saved', line() === 'success: No answer came back, but your note was saved.' && box() === '' && sent('add').length === 1 && $btn().text() === 'Post Note' && !$btn().prop('disabled') && !T.toasts.length, line());
    // it is not there
    await start([], NOANS); write('my words'); await post(2100);
    ok('FS-lost-not', /^warn: No answer came back and the note is not in the list\. Look again in a moment before you try again\. Your note is still in the box\.$/.test(line()) && box() === 'my words' && sent('add').length === 1 && !$btn().prop('disabled'), line());
    // the same words posted an hour ago, by the same person, in a list this page had not read: not this one
    await start([], NOANS); write('my words'); await post(); NOTES = [note(7, $.extend({}, mine, { CREATED_AT: '2026-12-23 11:00:00.000000' }))]; await wait(2100);
    ok('FS-lost-older', /^warn: .*is not in the list/.test(line()) && box() === 'my words', line());
    // a note that was there before the post is not it either
    await start([note(7, mine)], NOANS); write('my words'); await post(2100);
    ok('FS-lost-known', /^warn: .*is not in the list/.test(line()) && box() === 'my words', line());
    // with a file, of its size
    await start([], NOANS); write('my words'); pick(f); await post(); NOTES = [note(7, $.extend({ ATTACH_NAME: 'a.pdf', ATTACH_SIZE: '4' }, mine))]; await wait(2100);
    ok('FS-lost-file', /Your note and its file are still in the box\.$/.test(line()) && input().files.length === 1, line());
    // the list cannot be read either: a dropped line, or the sign-in server's redirect
    await start([], NOANS); write('my words'); await post(); LIST = function () { return { fail: 0 }; }; window.fetch = function (u, o) { T.fetched = [u, o.redirect]; return Promise.reject(new Error('down')); }; await wait(2100);
    ok('FS-lost-unread', /^warn: No answer came back, so it may have been saved\. Look at the list before you try again/.test(line()) && box() === 'my words' && T.fetched[1] === 'manual', line());
    await start([], NOANS); write('my words'); await post(); LIST = function () { return { fail: 0 }; }; window.fetch = function () { return Promise.resolve({ type: 'opaqueredirect', headers: { get: function () { return null; } } }); }; await wait(2100);
    ok('FS-lost-signin', /^error: Nothing was posted: your sign-in has run out\. Sign in again, then post: your note is still here\.$/.test(line()), line());
    // 503 without words is no answer; with words it is one
    await start([], { add: { fail: 503, json: { status: 'error', message: 'Busy: try again.' } } }); write('my words'); await post();
    ok('FS-lost-answer', line() === 'error: Error: Busy: try again.' && !$btn().prop('disabled'), line());
    // the sign-in ran out, said by the server
    await start([], { add: { fail: 401, hdr: { 'X-Penumbra-Auth': 'expired' } } }); write('my words'); await post(700);
    ok('FS-post-signin', /^error: Nothing was posted: your sign-in has run out/.test(line()) && box() === 'my words' && !T.toasts.length, line());
    // ...and the page cleared by the sign-in dialog right after: a toast, and again when the journal is opened
    await post(); shut(); await wait(700);
    ok('FS-post-signin-cleared', T.toasts.length === 1 && /^Your note was not posted: your sign-in has run out\./.test(T.toasts[0]), JSON.stringify(T.toasts));
    window.PenumbraJournal.open(); await wait(700);
    ok('FS-post-signin-again', /^error: Nothing was posted/.test(line()) && box() === 'my words', line());
    shut(); window.PenumbraJournal.open(); await wait(700); ok('FS-post-signin-once', line() === '', line());
    // a failure that came after the panel was closed, and the journal opened on another report first
    await start([], { add: { fail: 500, json: { status: 'error', message: 'Disk full.' } } }); write('my words'); $btn().trigger('click'); shut(); await wait(60);
    ok('FS-post-closed', T.toasts.length === 1 && /^NOT POSTED: Error: Disk full\. Your note is still/.test(T.toasts[0]), JSON.stringify(T.toasts));
    P.journalReportId = 'rpt2'; window.PenumbraJournal.open(); await wait(700); ok('FS-lost-other-report', line() === '', line());
    shut(); P.journalReportId = 'rpt1'; window.PenumbraJournal.open(); await wait(700); ok('FS-lost-this-report', /Disk full/.test(line()), line());
    // a main.js of before this module has nothing that finds the note: it may be saved, and the list is read again
    var find = P.journalFindSaved; delete P.journalFindSaved;
    await start([], { add: { fail: 504 } }); write('my words'); await post(); NOTES = [note(7, mine)]; await wait(2100);
    ok('FS-lost-old-main', /^warn: No answer came back, so it may have been saved\./.test(line()) && box() === 'my words' && $('#journalNotesList .journal-note[data-note-id="7"]').length === 1, line());
    P.journalFindSaved = find;
}
// a reply that is refused, an edit: how it ended, with the panel open, closed, or opened again before the answer
async function runEdits() {
    var th = [note(1, { CREATED_BY: 'kim' })];
    var reply = async function (ans) { await start(th, { add: ans }); $('#journalNotesList .journal-note-reply-btn').first().trigger('click'); write('my reply'); $btn().trigger('click'); shut(); await wait(30); };
    await reply({ fail: 404, json: { status: 'error', code: 'parent_gone', message: 'gone' } });
    ok('FS-reply-gone-closed', T.toasts.join() === 'Your reply was not posted: the note you were replying to has been deleted. Your text is still in the journal box.', T.toasts.join());
    await reopen(); ok('FS-reply-gone-again', /^warn: The note you were replying to has been deleted, so your reply was not posted\./.test(line()) && box() === 'my reply', line());
    await reply({ fail: 409, json: { status: 'error', code: 'privacy_changed', 'private': 0, message: 'x' } });
    ok('FS-reply-privacy-closed', T.toasts.length === 1 && /^Your reply was not posted: its thread was made visible to everyone who can open the report since you started it\./.test(T.toasts[0]), T.toasts.join());
    await reopen(); ok('FS-reply-privacy-again', /^warn: This thread was made visible to everyone/.test(line()) && box() === 'my reply', line());

    var edit = async function (ans, act, ms, priv) {
        await start([note(3, priv ? { IS_PRIVATE: '1' } : {})], { edit: ans }); $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-edit-btn').first().trigger('click'); await wait(10);
        write('other words'); $btn().trigger('click'); if (act) act(); await wait(ms || 40);
    };
    var editing = function () { return $('#journalComposer').hasClass('is-editing'); }, NOT = 'The edit of your note was not saved: ', shown = function () { return $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-body').text(); };
    var GONE = { fail: 404, json: { status: 'error', message: 'Note not found.' } }, NO = { ok: { status: 'error', message: 'Only the author.' } }, OK = { ok: { status: 'success', message: 'Note updated.' } };
    await edit(OK); ok('FS-edit-saved', line() === 'success: Note updated.' && !editing() && box() === '' && !T.toasts.length, line());
    await edit(OK, shut); ok('FS-edit-saved-closed', T.toasts.join() === 'Note updated.', T.toasts.join());
    await edit(GONE); ok('FS-edit-gone', /^warn: That note has been deleted, so the edit was not saved\. Your text is still in the box: Post Note adds it as a new note\.$/.test(line()) && box() === 'other words' && !editing() && $btn().text() === 'Post Note', line());
    await edit(GONE, null, 0, true); ok('FS-edit-gone-private', /Private is ticked, as the note was\.$/.test(line()) && $('#journalPrivateBox').prop('checked'), line());
    await edit(GONE, shut); ok('FS-edit-gone-closed', T.toasts.join() === NOT + 'the note has been deleted. Your text is still in the journal box: Post Note adds it as a new note.', T.toasts.join());
    await reopen(); ok('FS-edit-gone-again', line() === 'warn: ' + T.toasts[0] && box() === 'other words', line());
    await edit(NO); ok('FS-edit-refused', line() === 'error: Error: Only the author.' && editing() && box() === 'other words' && $btn().text() === 'Save', line());
    await edit(NO, shut); ok('FS-edit-refused-closed', T.toasts.join() === NOT + 'Only the author. It is still in the journal box.', T.toasts.join());
    await reopen(); ok('FS-edit-refused-again', line() === 'error: ' + NOT + 'Only the author.Your edit is still in the box: Save it, or cancel the edit.' && editing() && box() === 'other words' && $btn().text() === 'Save', line());
    // opened again before the answer: as with the panel open all along (2026-12-24, ntsweep: the edit, and its text, were gone)
    var slow = async function (ans) {
        await start([note(3)], { edit: ans }); $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-edit-btn').first().trigger('click'); await wait(10);
        write('other words'); T.delay = 400; $btn().trigger('click'); T.delay = 5; shut(); await reopen(); await wait(300);
    };
    await slow(GONE); ok('FS-edit-gone-reopened', line() === 'warn: That note has been deleted, so the edit was not saved. Your text is still in the box: Post Note adds it as a new note.' && box() === 'other words' && !editing() && $btn().text() === 'Post Note', line());
    // its Cancel pressed while it saves (2026-12-24, ntsweep): the words name the edit, and say where it is
    var cancelled = async function (ans) {
        await start([note(3)], { edit: ans }); $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-edit-btn').first().trigger('click'); await wait(10);
        write('other words'); T.delay = 120; $btn().trigger('click'); T.delay = 5; $('#journalComposer .journal-edit-cancel').trigger('click'); await wait(220);
    };
    await cancelled(NO); ok('FS-edit-refused-cancelled', line() === 'error: ' + NOT + 'Only the author. Your edit is kept: Edit on that note brings it back.' && !editing() && box() === '', line());
    $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-edit-btn').first().trigger('click'); await wait(10); ok('FS-edit-cancelled-back', editing() && box() === 'other words', box()); $('#journalComposer .journal-edit-cancel').trigger('click');
    await cancelled(GONE); ok('FS-edit-gone-cancelled', line() === 'warn: ' + NOT + 'the note has been deleted. Your edited text is kept: it comes back when the box is free, after the next post or when you open the journal again.' && !editing() && box() === '', line());
    shut(); await reopen(); ok('FS-edit-gone-cancelled-back', !editing() && box() === 'other words' && $btn().text() === 'Post Note', box()); write('');
    // a row's Shared note, changed by someone since: the text stays as a new note; changed to these very words: an earlier Save of them
    var CONF = function (t) { return { fail: 409, json: { status: 'error', conflict: true, message: 'Someone changed it.', current: { ID: 3, NOTE_TEXT: t } } }; };
    await edit(CONF('theirs')); ok('FS-edit-conflict', line() === 'error: Error: Someone changed it. Your text is still in the box: Post Note adds it as a new note.' && box() === 'other words' && !editing(), line());
    await edit(CONF('other words')); ok('FS-edit-conflict-own', line() === 'success: No change.' && box() === '' && !editing(), line());
    // no answer: the note is read again
    var NOANS = { fail: 0 }, now = function (t) { NOTES = [note(3, { NOTE_TEXT: t })]; };
    await edit(NOANS); ok('FS-edit-noanswer', sent('edit').length === 1 && /^info: No answer came back\. Looking whether/.test(line()) && box() === 'other words' && $btn().prop('disabled') && $btn().text() === 'Checking…', line());
    now('other words'); await wait(2100);
    ok('FS-edit-look-saved', line() === 'success: No answer came back, but the edit of your note was saved.' && box() === '' && !editing() && $btn().text() === 'Post Note' && !$btn().prop('disabled') && shown() === 'other words' && sent('edit').length === 1, line());
    await edit(NOANS); now('other words'); write('other words and more'); await wait(2100);
    ok('FS-edit-look-typed', /was saved\. What you typed since is still in the box: save it as well\.$/.test(line()) && editing() && box() === 'other words and more', line());
    answers({ edit: OK }); await post(); ok('FS-edit-look-typed-base', sent('edit').length === 2 && sent('edit')[1].body.base_text === 'other words' && !editing(), JSON.stringify(sent('edit')[1] && sent('edit')[1].body));
    await edit(NOANS, null, 2200); ok('FS-edit-look-not', line() === 'warn: No answer came back, and the note is as it was: save it again.' && editing() && box() === 'other words' && !$btn().prop('disabled') && $btn().text() === 'Save', line());
    await edit(NOANS); now('someone else'); await wait(2100); ok('FS-edit-look-other', /^warn: No answer came back, and the note is not as you typed it/.test(line()) && editing() && box() === 'other words' && shown() === 'someone else', line() + ' ' + shown());
    await edit(NOANS); LIST = function () { return { fail: 500 }; }; await wait(2100); ok('FS-edit-look-unread', /^warn: No answer came back, so the edit of your note may have been saved\. Save it again in a moment/.test(line()) && editing(), line());
    await edit(NOANS); LIST = function () { return { fail: 401, hdr: { 'X-Penumbra-Auth': 'expired' } }; }; await wait(2100); ok('FS-edit-look-signin', /^error: Nothing was saved: your sign-in has run out\./.test(line()) && editing() && box() === 'other words', line());
    await edit({ fail: 401, hdr: { 'X-Penumbra-Auth': 'expired' } }); ok('FS-edit-signin', /^error: Nothing was saved: your sign-in has run out\./.test(line()) && sent('list').length === 1, line());
    // ...closed meanwhile; opened again meanwhile (2026-12-24, ntsweep: the edit was gone)
    await edit(NOANS, shut, 2200); ok('FS-edit-look-closed', T.toasts.join() === 'The edit of your note got no answer, and the note is as it was: the edit was not saved. It is still in the journal box.', T.toasts.join());
    await edit(NOANS, shut); await reopen(); await wait(2100); ok('FS-edit-look-reopened', line() === 'warn: No answer came back, and the note is as it was: save it again.' && editing() && box() === 'other words' && !$btn().prop('disabled') && $btn().text() === 'Save' && !T.toasts.length, line() + ' ' + T.toasts.join());
}
async function runClear() {   // a note's text taken away: a row's note that others answered (its files stay), no other; mention e-mails held back
    var OK = { edit: { ok: { status: 'success', message: 'Note updated.' } } }, row = function (k, o) { return $.extend({ SCOPE: 'row', ROW_KEY: k }, o); }, r = {};
    await start([note(1, row('k1', { NOTE_TEXT: 'the shared words' })), note(2, row('k1', { PARENT_ID: '1', CREATED_BY: 'kim', NOTE_TEXT: '', ATTACH_NAME: 'k.pdf', ATTACH_SIZE: '5' })), note(3, row('k2', { NOTE_TEXT: 'alone' })),
        note(4, { NOTE_TEXT: 'a report note' }), note(5, { PARENT_ID: '4', CREATED_BY: 'kim', NOTE_TEXT: 'answer' })], OK);
    for (var id of [1, 3, 4]) {
        var n = sent('edit').length; $('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-edit-btn').first().trigger('click'); await wait(10); write(''); await post();
        r[id] = (sent('edit').length - n) + ' ' + line(); $('#journalComposer .journal-edit-cancel').trigger('click'); await wait(10);
    }
    ok('FS-edit-clear-answered', r[1] === '1 success: Note updated.' && sent('edit')[0].body.note_text === '' && String(sent('edit')[0].body.note_id) === '1', r[1] + ' ' + JSON.stringify(sent('edit')[0] && sent('edit')[0].body));
    ok('FS-edit-clear-others', r[3] === '0 warn: A note needs some text. To take it away, delete it.' && r[4] === r[3], r[3] + ' / ' + r[4]);
    await start([note(3)], { edit: { ok: { status: 'success', message: 'Note updated.', mention_results: [{ user: 'kim', authorized: true, emailed: false, skipped: 'mail_budget' }], mail_notice: 'Mention e-mails are limited to <i>60</i> an hour & held.' } } });
    $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-edit-btn').first().trigger('click'); await wait(10); write('hi @kim'); await post();
    ok('FS-edit-notice', line() === 'warn: Note updated. Mention e-mails are limited to <i>60</i> an hour & held.', line());
}
async function runDelete() {
    var OK = { 'delete': { ok: { status: 'success', message: 'Note deleted.' } } }, others = [note(1), note(2, { PARENT_ID: '1', CREATED_BY: 'kim', ATTACH_NAME: 'k.pdf', ATTACH_SIZE: '5' }), note(3)];
    await start(others, OK);
    ok('FS-del-bar', x(1).attr('aria-disabled') === 'true' && x(1).attr('title') === P.journalDeleteBar(others, others[0]) && /other people added/.test(x(1).attr('title')) && x(3).attr('aria-disabled') === undefined && x(3).attr('title') === 'Delete this note', x(1).attr('title'));
    x(1).trigger('click'); await wait(30);
    ok('FS-del-bar-click', !T.asked.length && !sent('delete').length && line() === 'warn: ' + x(1).attr('title'), line());
    x(3).trigger('click'); await wait(30);
    ok('FS-del-free', T.asked.length === 1 && JSON.stringify(sent('delete')[0].body.reply_ids) === '[]' && line() === 'success: Note deleted.', JSON.stringify(sent('delete')[0] && sent('delete')[0].body));
    __pv.canEditReport = true; await start(others, OK);
    ok('FS-del-editor', x(1).attr('aria-disabled') === undefined, 'an editor may');
    __pv.canEditReport = false;
    // a row's note that others answered, on a report with one Shared note a row: "clear its text instead" is said of the row's newest open note only
    var R = function (id, at, o) { return note(id, $.extend({ SCOPE: 'row', ROW_KEY: 'k1', CREATED_AT: '2026-' + at + ' 10:00:00' }, o)); }, kid = R(2, '10-02', { PARENT_ID: '1', CREATED_BY: 'lee' }), base = [R(1, '10-01'), kid];
    var bar = function (more) { return /You can clear its text instead: the files stay\.$/.test(P.journalDeleteBar(base.concat(more || []), base[0])); };
    T.shared = true;
    ok('FS-del-bar-clear', bar() && bar([R(3, '09-30')]) && bar([R(3, '12-20', { IS_PRIVATE: '1' })]) && bar([R(3, '12-20', { ROW_KEY: 'k2' })]) && bar([R(3, '12-20', { PARENT_ID: '1' })]) && bar([note(3, { CREATED_AT: '2026-12-20 10:00:00' })]),
        [bar(), bar([R(3, '09-30')]), bar([R(3, '12-20', { IS_PRIVATE: '1' })]), bar([R(3, '12-20', { ROW_KEY: 'k2' })])].join());
    ok('FS-del-bar-older', !bar([R(3, '12-20')]) && !bar([R(3, '10-01')]) && bar([R(0, '10-01')]) && /only the report's owner or editors can delete it\.$/.test(P.journalDeleteBar(base.concat([R(3, '12-20')]), base[0])), P.journalDeleteBar(base.concat([R(3, '12-20')]), base[0]));
    T.shared = false;
    // a public reply in a thread that is private through its first note
    var own = { ATTACH_NAME: 'r.pdf', ATTACH_SIZE: '5', PARENT_ID: '1' };
    await start([note(1, { IS_PRIVATE: '1' }), note(2, own)], OK); x(2).trigger('click'); await wait(30);
    ok('FS-del-private', T.asked.length === 1 && /^Delete this private note\?/.test(T.asked[0]) && /cannot be restored/.test(T.asked[0]), T.asked[0]);
    await start([note(1), note(2, own)], OK); x(2).trigger('click'); await wait(30);
    ok('FS-del-public', T.asked.length === 1 && /^Delete this note\?/.test(T.asked[0]) && /where you can restore it/.test(T.asked[0]), T.asked[0]);
    // the panel closed meanwhile; no answer
    await start([note(3)], OK); x(3).trigger('click'); shut(); await wait(30);
    ok('FS-del-late', T.toasts.join() === 'Note deleted.', T.toasts.join());
    var priv = function () { $('#journalNotesList .journal-note[data-note-id="3"] .journal-note-priv-btn').first().trigger('click'); };
    await start([note(3)], { set_private: { ok: { status: 'success', audience: [] } } }); priv(); shut(); await wait(30);
    ok('FS-priv-late', T.toasts.join() === 'Made private: only you can see this thread now.', T.toasts.join());
    await start([note(3)], { set_private: { fail: 500, json: { status: 'error', message: 'Not now.' } } }); priv(); shut(); await wait(30);
    ok('FS-priv-late-failed', T.toasts.join() === 'Error: Not now.', T.toasts.join());
    window.PenumbraJournal.open(); await wait(60); ok('FS-priv-late-again', line() === 'error: Error: Not now.', line());
    await start([note(3)], { 'delete': { fail: 0 } }); x(3).trigger('click'); await wait(30);
    var n = sent('list').length, said = line(); await wait(2100);
    ok('FS-del-noanswer', /^warn: No answer came back, so the note may have been deleted/.test(said) && sent('list').length === n + 1, said + ' ' + n);
    await start([note(3, { IS_PRIVATE: '1' })], { set_private: { fail: 0 } }); priv(); await wait(30);
    n = sent('list').length; said = line(); NOTES = [note(3)]; await wait(2100);
    ok('FS-priv-noanswer', /^warn: No answer came back, so who sees this thread may have been changed/.test(said) && sent('list').length === n + 1 && !$('#journalNotesList .journal-note[data-note-id="3"]').hasClass('is-private'), said + ' ' + n);
}
// <said.js>
// (2026-12-27, ftidy) what the line says of the box's file goes once another is picked or that one is taken out; what it says of anything else stays
async function runSaid() {
    var f = new File(['abc'], 'a.pdf', { type: 'application/pdf' }), g = new File(['abcd'], 'b.pdf', { type: 'application/pdf' }), s = [];
    var other = function () { var dt = new DataTransfer(); dt.items.add(g); input().files = dt.files; $(input()).trigger('change'); }, out = function () { $('#journalComposer .journal-attach-clear').first().trigger('click'); };
    var one = async function (reply, then, before) { if (reply) answers({ add: reply }); write('w'); if (!before) { pick(f); $('#journalComposer .journal-attach-selected').append('<button type="button" class="journal-attach-clear">x</button>'); } else before(); await post(); var was = line(); then(); return was + ' > ' + line(); };
    await start();
    s.push(await one(null, other, function () { pick(new File(['abc'], 'macro.docm')); }));
    s.push(await one({ fail: 400, json: { status: 'error', message: 'It is no PDF.' } }, other));
    s.push(await one({ fail: 413 }, other));
    s.push(await one({ fail: 409, json: { status: 'error', code: 'upload', message: 'Send it again.' } }, out));
    s.push(await one({ fail: 400, json: { status: 'error', code: 'doc_type', field: 'expires_on', message: 'No such day.' } }, other));
    answers({ add: { fail: 0 } }); write('w'); pick(f); T.delay = 900; $btn().trigger('click'); await wait(600); var c = document.querySelector('.pnb-upbar-cancel'), up = !!c; if (c) c.click(); await wait(500); T.delay = 5;   // Cancel in the bar while it is sent
    up = up && /^warn: Sending the file was cancelled/.test(line()); s.push(line()); other(); s[s.length - 1] += ' > ' + line();
    s.push(await one(null, other, function () { pick(f); half($('#journalComposer .journal-doc-date')[0]); }));
    var ab = Blob.prototype.arrayBuffer;   // saved again, moved or deleted since: the browser cannot read it (the first look is the page's; went() reads for its clock after it), and nothing is sent
    s.push(await one(null, other, function () { pick(f); Blob.prototype.arrayBuffer = function () { Blob.prototype.arrayBuffer = ab; return Promise.reject(new DOMException('gone', 'NotReadableError')); }; })); Blob.prototype.arrayBuffer = ab; ok('FT-said-changed-since', / The file was changed, moved or deleted on this computer since it was picked: pick it again\. > $/.test(s[7]), s[7]);
    ok('FT-said-goes', s.length === 8 && up && s.every(function (x) { return /^(error|warn): .+ > $/.test(x); }) && box() === 'w' && input().files.length === 1 && input().files[0].name === 'b.pdf' && sent('add').length === 5, s.join(' | ') + ' ' + sent('add').length);
    s = [await one({ fail: 400, json: { status: 'error', code: 'cap', message: 'This report is full.' } }, other), await one({ fail: 500, json: { status: 'error', message: 'Disk.' } }, out)];
    ok('FT-said-of-the-note-stays', s.join(' | ') === 'error: Error: This report is full. > error: Error: This report is full. | error: Error: Disk. > error: Error: Disk.', s.join(' | '));
    s = await one({ fail: 400, json: { status: 'error', message: 'It is no PDF.' } }, function () { $('#journalStatusLine').text('Something newer.'); other(); });
    ok('FT-said-since-stays', / > error: Something newer\.$/.test(s), s);
    // one that went well after it is not taken for it
    await one({ fail: 400, json: { status: 'error', message: 'It is no PDF.' } }, function () { }); answers({ add: { ok: { status: 'success', 'private': 0, attachment: { note_id: 9 } } } }); await post(); s = line(); other();
    ok('FT-said-saved-stays', s === 'success: Note saved.' && line() === s, s + ' > ' + line());
    out(); input().value = '';
}
// </said.js>
runPost().then(runSaid).then(runLost).then(runEdits).then(runClear).then(runDelete).catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(function () {
    document.getElementById('out').textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
});
