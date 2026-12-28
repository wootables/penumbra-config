// (2026-12-26, addfiles) "Add files" on the Files tab, the sending: what is looked at before anything is sent, what each request holds, one file after
// another, a file that is refused, what stops the rest (a limit, Stop, Cancel, a sign-in that ran out, a lost connection), the one note of a row of Shared
// notes, the panel closed and the report another meanwhile, what is said at the end, and the keyboard's place.   client_add_tests.js: the form itself.
//   py -3 client_add.py --tests client_addsend_tests.js [--app <app dir>]
function names1() { return names().sort().join(','); }
function sentNames() { return adds().map(function (q) { return q.file_name; }).join(','); }
function only(re, ans) { S.fail = function (q) { return q.action === 'add' && re.test(q.file_name) ? (typeof ans === 'function' ? ans(q) : ans) : null; }; }
var CAP = { status: 400, json: { status: 'error', code: 'cap', message: 'This report has reached the maximum of 500 journal notes. Delete old notes first.' } };

async function runWrong() {   // looked at first: nothing is sent, and the reader is in the first box that is wrong
    await start('editor', 0, 0, true); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]);
    A(1).find('.journal-doc-date')[0].value = '2/3'; A(1).find('.journal-doc-date')[0].dispatchEvent(new Event('input', { bubbles: true })); await typeRow(2, 'nobody'); await add();
    ok('AS-looked-at-first', adds().length === 0 && err(0) === '' && err(1) !== '' && /^Pick the row from the list, or empty the box/.test(err(2)) && here() === 'journal-doc-date@1' && go() === 'Add 3 files', errs() + ' / ' + here());
    await day(1, 'date', '12/20/2026'); await day(1, 'exp', '12/1/2026'); await typeRow(2, ''); await add();
    ok('AS-expires-before-it-is-dated', adds().length === 0 && err(1) !== '' && err(2) === '' && here() === 'journal-doc-exp@1', errs() + ' ' + here());
    await day(1, 'exp', ''); await note(0, 'x'.repeat(8001)); await add();
    ok('AS-note-too-long', adds().length === 0 && err(0) === 'Its note is too long: 8,001 characters (the most is 8,000).' && here() === 'jf-a-note@0' && err(1) === '', errs() + ' ' + here());
    var m = ''; for (var i = 0; i < 21; i++) m += ' @user' + i; await note(0, m); await add();
    ok('AS-too-many-people', adds().length === 0 && err(0) === 'Its note mentions 21 people: at most 20 people per note.', errs());
    await note(0, 'fine'); await takeRow(0, 'irb-7'); setRows(COLS, ROWS, ['PROTOCOL', 'PI']); await add();
    ok('AS-row-known-by-other-columns', adds().length === 0 && /known by other columns than when it was picked/.test(err(0)) && here() === 'jf-a-unrow@0', errs() + ' ' + here());
    setRows(COLS, ROWS); setKeyDirty(true); await add(); var e1 = err(0); setKeyDirty(false); window._penumbraJournalRowNotes = false; await add(); var e2 = err(0); window._penumbraJournalRowNotes = true;
    ok('AS-row-cannot-be-now', adds().length === 0 && /cannot go on this row now: Save the report first/.test(e1) && /takes no notes on its rows any more/.test(e2), e1 + ' / ' + e2);
    await add(); ok('AS-then-it-goes', adds().length === 3 && form() === 'none', adds().length + ' ' + form() + ' ' + errs());
    // a key typed whole and Add pressed at once is that row; a name not looked at yet is waited for
    await start('reader', 0, 0); await pick([F('A.pdf')]); box(0).value = 'iacuc 21 124'; box(0).dispatchEvent(new Event('input', { bubbles: true })); await add();
    ok('AS-key-typed-and-add', adds().length === 1 && adds()[0].row_key === 'IACUC-21-124', JSON.stringify(adds().map(function (q) { return q.row_key; })) + errs());
    await start('reader', 0, 0); var named = Penumbra.journalRows.named; Penumbra.journalRows.named = function (n, then) { var t = setTimeout(function () { then('IRB-7'); }, 400); return function () { clearTimeout(t); }; };
    await pick([F('IRB-7.pdf')]); click('.jf-a-go'); click('.jf-a-go'); await wait(100); var early = adds().length; await wait(700); await done(); Penumbra.journalRows.named = named;
    ok('AS-add-before-the-name-was-looked-at', early === 0 && adds().length === 1 && adds()[0].row_key === 'IRB-7', early + ' ' + JSON.stringify(adds().map(function (q) { return q.row_key; })));
}
async function runGoes() {   // what goes out
    await start('editor', 1, 0, true); await pick([F('A.pdf', 1200), F('IRB-7 B.pdf')]);
    await type(0, 'Protocol'); await day(0, 'date', '12/1/2026'); await note(0, 'See @alee and @me'); await wait(300); T.ajax = [];
    click('.jf-a-go'); await wait(5);
    ok('AS-while-it-goes', go() === 'Adding 1 of 2\u2026 (off)' && say('.jf-a-cancel') === 'Stop' && here() === 'jf-a-go' && A(1).find('.jf-a-state').text() === 'Waiting' && A(0).find('select, input').get().every(function (x) { return x.disabled; }) && A(1).find('.jf-a-note').attr('contenteditable') === 'false' && !A(0).find('.jf-a-x').is(':visible') && A(1).find('.jf-a-x').is(':visible') && !$('.jf-a-all').is(':visible'), go() + ' ' + say('.jf-a-cancel') + ' ' + here());
    key('Enter', A(1).find('.jf-a-note')[0], { ctrlKey: true }); click('.jf-a-go');   // pressed again: once is enough
    await until(function () { return form() === 'none'; }); await idle();
    var a = adds()[0], b = adds()[1];
    ok('AS-first-request', a.report_id === 'rpt1' && a.file_name === 'A.pdf' && a.attachment.size === 1200 && a.note_text === 'See @alee and @me' && a.scope === undefined && a.row_key === undefined && a['private'] === undefined && a.doc_type === 'Protocol' && a.doc_group === 'IACUC' && a.doc_date === '2026-12-01' && a.expires_on === '2029-12-01', JSON.stringify(a));
    ok('AS-its-people', JSON.parse(a.mentions).map(function (m) { return m.user + ':' + m.name; }).join() === 'alee:Ann Lee,me:', a.mentions);
    ok('AS-second-request', b.scope === 'row' && b.row_key === 'IRB-7' && b.key_cols === '["PROTOCOL"]' && JSON.parse(b.row_snapshot).PI === 'Park, Lee' && b.note_text === '' && b.mentions === '[]' && b.parent_id === undefined && !b.doc_type, JSON.stringify(b).slice(0, 400));
    ok('AS-one-after-another', adds().length === 2 && T.most === 1, adds().length + ' at once ' + T.most);
    ok('AS-end', names1() === 'A.pdf,Doc 1.pdf,IRB-7 B.pdf' && acts('list').length === 1 && T.rowChanged === 1 && at() === 'jfAddBtn' && /^2 files were added\. .*1 person was notified by email\./.test(line()) && $('#journalStatusLine').attr('data-kind') === 'success' && $('#journalTabBtnFiles').text() === 'Files 3 files', names1() + ' / ' + line() + ' / lists ' + acts('list').length + ' ' + at() + ' ' + $('#journalTabBtnFiles').text());
    await start('reader', 0, 0); await pick([F('IRB-7.pdf')]); await add();
    ok('AS-one-on-a-row', line() === '\u201cIRB-7.pdf\u201d was added to the row IRB-7.' && T.rowChanged === 1, line());
    await start('reader', 0, 0); await pick([F('<i>.pdf')]); click('.jf-a-private'); await add();
    ok('AS-one-private', line() === '\u201c<i>.pdf\u201d was added.' && adds()[0]['private'] === '1' && T.rowChanged === 0 && S.notes[0].IS_PRIVATE === '1', line() + ' ' + adds()[0]['private']);
    await start('reader', 0, 0); await pick([F('A.pdf')]); await note(0, 'Hi @zout'); await add();
    ok('AS-someone-who-cannot-open-it', /1 of the mentioned people is not on the access list, so was not emailed and cannot open the report\./.test(line()) && $('#journalStatusLine').attr('data-kind') === 'warn', line());
    // the row as it is now, not as when it was picked; gone from the report since: as it was
    await start('reader', 0, 0); await pick([F('IRB-7.pdf'), F('PRJ-503.pdf')]); setRows(COLS, [['IRB-7', 'New, Name', 'T', 'S']]); await add();
    ok('AS-row-as-it-is-now', JSON.parse(adds()[0].row_snapshot).PI === 'New, Name' && adds()[1].row_key === 'PRJ-503' && JSON.parse(adds()[1].row_snapshot).PI === 'Many, Person', JSON.stringify(adds().map(function (q) { return q.row_snapshot; })));
}
async function runRefused() {
    await start('editor', 0, 0, true); await pick([F('A.pdf'), F('Bad.pdf'), F('C.pdf')]); await note(1, 'its words');
    only(/Bad/, { status: 400, json: { status: 'error', code: 'kind', message: 'This file is not what its name says.' } }); await add();
    ok('AS-one-refused', sentNames() === 'A.pdf,Bad.pdf,C.pdf' && form() === 'Bad.pdf' && err(0) === 'This file is not what its name says.' && noteOf(0) === 'its words' && go() === 'Add file' && here() === 'jf-a-go' && line() === '2 files were added. \u201cBad.pdf\u201d was not added: the reason is under it.' && $('#journalStatusLine').attr('data-kind') === 'warn', form() + ' / ' + err(0) + ' / ' + line() + ' / ' + here());
    T.ajax = []; await add(); var again = sentNames(); S.fail = null; T.ajax = []; await add();
    ok('AS-refused-then-taken', again === 'Bad.pdf' && sentNames() === 'Bad.pdf' && form() === 'none' && names1() === 'A.pdf,Bad.pdf,C.pdf', again + ' ' + names1());
    // its type is not on the list any more: the list as it is now, and the reader in that box
    await start('editor', 1, 0, true); await pick([F('A.pdf')]); await type(0, 'Protocol'); only(/A/, { status: 400, json: { status: 'error', code: 'doc_type', field: 'doc_type', message: 'This type is not on the list any more.', types: [{ name: 'Budget', group: '', months: null }] } }); await add();
    ok('AS-type-off-the-list', err(0) === 'This type is not on the list any more.' && here() === 'journal-doc-type@0' && A(0).find('.journal-doc-type option').map(function () { return $(this).attr('data-name') || '-'; }).get().join() === '-,Budget,Protocol', err(0) + ' ' + here() + ' ' + A(0).find('.journal-doc-type option').map(function () { return $(this).attr('data-name') || '-'; }).get().join());
    menu(1, '.jf-det-btn'); await wait(30); var dt1 = item(1).find('.jf-docform .journal-doc-type option').map(function () { return $(this).attr('data-name') || '-'; }).get().join();   // (main.js sees to the note boxes and this form)
    ok('AS-type-list-of-the-tab-too', dt1 === '-,Budget', dt1);
    // about the journal, not the file: the rest is not sent
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/B/, CAP); await add();
    ok('AS-a-limit-stops-it', sentNames() === 'A.pdf,B.pdf' && form() === 'B.pdf,C.pdf' && /maximum of 500/.test(err(0)) && err(1) === '' && line() === '\u201cA.pdf\u201d was added. \u201cB.pdf\u201d was not added: the reason is under it. One file was not sent.' && A(1).find('.jf-a-state').text() === '' && !A(1).find('input').prop('disabled'), sentNames() + ' / ' + form() + ' / ' + line());
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); only(/A/, { ok: { status: 'error', message: 'The journal tables have not been installed yet.' } }); await add();
    ok('AS-an-error-of-the-journal', sentNames() === 'A.pdf' && /not been installed/.test(err(0)), sentNames() + ' ' + errs());
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/./, { status: 403, json: { status: 'error', message: 'You cannot write notes here.' } }); await add();
    ok('AS-no-access-stops-it', sentNames() === 'A.pdf' && form() === 'A.pdf,B.pdf,C.pdf' && $('#journalStatusLine').attr('data-kind') === 'error', sentNames() + ' ' + line());
    // a server in trouble: one more try with the next file, then no more
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/./, { status: 500, json: { status: 'error', message: 'Something went wrong.' } }); await add();
    ok('AS-two-server-errors-stop-it', sentNames() === 'A.pdf,B.pdf' && /2 files were not added: the reason is under each\. One file was not sent\./.test(line()), sentNames() + ' ' + line());
}
async function runStop() {
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); S.addLat = 200; click('.jf-a-go'); await wait(50); click('.jf-a-cancel'); var w = $('.jf-a-cancel').text() + ' ' + $('.jf-a-cancel').attr('aria-disabled');
    await until(function () { return !/Adding/.test(go()); }); await idle();
    ok('AS-stop', sentNames() === 'A.pdf' && form() === 'B.pdf,C.pdf' && w === 'Stopping\u2026 true' && line() === '\u201cA.pdf\u201d was added. 2 files were not sent.' && names1() === 'A.pdf' && here() === 'jf-a-cancel' && $('.jf-a-cancel').text() === 'Cancel', sentNames() + ' / ' + form() + ' / ' + w + ' / ' + line() + ' ' + here());
    // the last one on its way: nothing left to stop
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); S.addLat = 200; click('.jf-a-go'); await wait(300); var last = go() + ' ' + $('.jf-a-cancel').attr('aria-disabled'); click('.jf-a-cancel'); await until(function () { return form() === 'none'; }); await idle();
    ok('AS-stop-on-the-last', last === 'Adding 2 of 2\u2026 (off) true' && sentNames() === 'A.pdf,B.pdf' && line() === '2 files were added.', last + ' ' + line());
    // Cancel on the bar of the one on its way: it is not added, the rest is not sent
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf', 3 * 1048576), F('C.pdf')]); S.addLat = function (q) { return q.file_name === 'B.pdf' ? 2000 : 20; }; click('.jf-a-go'); await until(function () { return A(1).find('.pnb-upbar').length; }); UP(0.5); await wait(30);
    var bar = A(1).find('.pnb-upbar-text').text(), stopHid = $('.jf-a-cancel').css('visibility'); click(A(1).find('.pnb-upbar-cancel')); await wait(60); await idle();
    ok('AS-cancel-on-the-bar', bar === 'Sending B.pdf: 1.5 MB of 3.0 MB (50%)' && stopHid === 'visible' && sentNames() === 'A.pdf,B.pdf' && form() === 'B.pdf,C.pdf' && names1() === 'A.pdf' && line() === '\u201cA.pdf\u201d was added. Sending \u201cB.pdf\u201d was cancelled: it was not added. One file was not sent.' && !$('.pnb-upbar').length && here() === 'jf-a-go' && errs() === '', bar + ' / ' + form() + ' / ' + line() + ' / ' + here());
    // one file alone: its bar has the only Cancel
    await start('reader', 0, 0); await pick([F('A.pdf', 3 * 1048576)]); S.addLat = 500; click('.jf-a-go'); await wait(30); var h = $('.jf-a-cancel').css('visibility'), g = go(); UP(1); await wait(10); var t = A(0).find('.pnb-upbar-text').text(); await until(function () { return form() === 'none'; }); await idle();
    ok('AS-one-alone', h === 'hidden' && g === 'Adding\u2026 (off)' && t === 'Checking and saving A.pdf\u2026' && line() === '\u201cA.pdf\u201d was added.', h + ' ' + g + ' ' + t + ' ' + line());
    // taken out while it waits, others put in: those wait for the next Add
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); S.addLat = 200; click('.jf-a-go'); await wait(30); click(A(1).find('.jf-a-x')); await wait(5); var k = here(), g1 = go(); await pick([F('D.pdf')]); var dn = A(2).find('.jf-a-state').text(), dx = A(2).find('input').prop('disabled');
    await until(function () { return !/Adding/.test(go()); }); await idle();
    ok('AS-out-and-in-meanwhile', k === 'jf-a-x@1' && g1 === 'Adding 1 of 2\u2026 (off)' && dn === '' && dx === false && sentNames() === 'A.pdf,C.pdf' && form() === 'D.pdf' && go() === 'Add file' && line() === '2 files were added.', [k, g1, dn, dx, sentNames(), form(), line()].join(' / '));
    // the x the reader is on goes as its file is sent: Add has the keyboard
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); S.addLat = 200; click('.jf-a-go'); await wait(30); A(1).find('.jf-a-x')[0].focus(); await wait(250); var f1 = here(); await until(function () { return form() === 'none'; }); await idle();
    ok('AS-keyboard-when-its-button-goes', f1 === 'jf-a-go' && at() === 'jfAddBtn', f1 + ' ' + at());
    // elsewhere by then: left alone
    await start('reader', 2, 0); await pick([F('A.pdf')]); S.addLat = 100; click('.jf-a-go'); await wait(20); $('#jfFilter')[0].focus(); await until(function () { return form() === 'none'; }); await idle();
    ok('AS-keyboard-elsewhere-stays', at() === 'jfFilter', at());
}
async function runLost() {
    var OUTX = { status: 401, json: { status: 'error', message: 'Expired' }, hdr: { 'X-Penumbra-Auth': 'expired' } };
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/B/, OUTX); await add();
    ok('AS-signed-out', sentNames() === 'A.pdf,B.pdf' && form() === 'B.pdf,C.pdf' && errs() === '' && line() === '\u201cA.pdf\u201d was added. The rest was not added: your sign-in has run out. Sign in again, then press Add.', sentNames() + ' / ' + line() + ' / ' + errs());
    await start('reader', 0, 0); await pick([F('A.pdf')]); only(/A/, OUTX); await add(); ok('AS-signed-out-first', line() === 'Nothing was added: your sign-in has run out. Sign in again, then press Add.' && $('#journalStatusLine').attr('data-kind') === 'error', line());
    // no answer, but it is there: it counts as added, and is never sent twice
    await start('reader', 0, 0); await pick([F('A.pdf', 1111), F('B.pdf', 2222), F('C.pdf')]); only(/B/, function (q) { addNote(q); return { net: true }; }); click('.jf-a-go'); await until(function () { return /No answer/.test(A(1).find('.jf-a-state').text()); }, 3000); var looking = A(1).find('.jf-a-state').text();
    await until(function () { return form() === 'none'; }, 20000); await idle();
    ok('AS-no-answer-but-there', /^No answer came back\. Looking whether it was added/.test(looking) && sentNames() === 'A.pdf,B.pdf,C.pdf' && names1() === 'A.pdf,B.pdf,C.pdf' && line() === '3 files were added.', looking + ' ' + sentNames() + ' ' + line() + form());
    // no answer and not there: said, the rest waits, and it is not sent again by itself
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/B/, { net: true }); await add();
    ok('AS-no-answer-not-there', sentNames() === 'A.pdf,B.pdf' && form() === 'B.pdf,C.pdf' && /^No answer came back, and the file was not in the list\./.test(err(0)) && line() === '\u201cA.pdf\u201d was added. No answer came back for \u201cB.pdf\u201d: see under it. One file was not sent.', sentNames() + ' / ' + err(0) + ' / ' + line());
    // the same file had been added before: that one is not taken for it
    await start('reader', 0, 0); await pick([F('A.pdf', 1111)]); await add(); await pick([F('A.pdf', 1111)]); only(/A/, { net: true }); T.ajax = []; await add();
    ok('AS-an-older-one-is-not-it', form() === 'A.pdf' && /not in the list/.test(err(0)), form() + ' ' + err(0));
}
async function runTwins() {
    // two of one name in the form, the second without an answer: the first is not taken for it
    await start('reader', 0, 0); await pick([F('A.pdf', 1111), F('A.pdf', 1111, { lm: 9999 })]); var k = 0; S.fail = function (q) { return q.action === 'add' && ++k === 2 ? { net: true } : null; }; await add();
    ok('AS-one-of-this-run-is-not-it', adds().length === 2 && form() === 'A.pdf' && /not in the list/.test(err(0)) && /^\u201cA\.pdf\u201d was added\./.test(line()), adds().length + ' ' + form() + ' ' + line());
    // a report whose text the server cannot read (encrypted): whether its journal is on goes along
    await start('reader', 0, 0); var enc = Penumbra.dictEncrypted; Penumbra.dictEncrypted = function () { return true; }; await pick([F('A.pdf')]); await add(); var j0 = adds()[0].journal_on; window._penumbraJournalWasOnAtLoad = true; await pick([F('B.pdf')]); await add(); var j1 = adds()[1].journal_on; window._penumbraJournalWasOnAtLoad = false; Penumbra.dictEncrypted = enc; await pick([F('C.pdf')]); await add();
    ok('AS-journal-on-goes-along', j0 === '0' && j1 === '1' && adds()[2].journal_on === undefined, j0 + ' ' + j1 + ' ' + adds()[2].journal_on);
    // sent with Ctrl+Enter from a note: that note is shut now, so Add has the keyboard; and the button to add files at the end
    await start('reader', 0, 0); await pick([F('A.pdf')]); await note(0, 'x'); S.addLat = 200; key('Enter', A(0).find('.jf-a-note')[0], { ctrlKey: true }); await wait(20); var h = here(); await done();
    ok('AS-sent-from-its-note', h === 'jf-a-go' && at() === 'jfAddBtn' && form() === 'none', h + ' ' + at());
}
async function runShared() {   // a row in Shared-note mode has one note: a file goes on it as a reply, the first one is it
    var sh = Penumbra.journalRows.shared, rt = Penumbra.journalRows.root, asked = 0;
    async function shared(n) { await start('reader', n || 0, 0); S.shared = true; asked = 0; Penumbra.journalRows.shared = function () { return true; }; Penumbra.journalRows.root = function (k) { asked++; var d = $.Deferred(); setTimeout(function () { if (S.rootFail) d.reject(S.rootFail); else { var r = S.notes.filter(function (x) { return x.SCOPE === 'row' && x.ROW_KEY === k && !x.PARENT_ID; })[0]; d.resolve(r ? r.ID : null); } }, 10); return d.promise(); }; }
    await shared(1); S.notes[0].SCOPE = 'row'; S.notes[0].ROW_KEY = 'IRB-7'; await pick([F('IRB-7.pdf')]); await add();
    ok('AS-shared-reply', adds().length === 1 && adds()[0].parent_id === '1' && adds()[0].row_snapshot === undefined && adds()[0].row_key === 'IRB-7' && form() === 'none', JSON.stringify(adds()));
    await shared(0); await pick([F('IRB-7 a.pdf'), F('IRB-7 b.pdf')]); await add();
    ok('AS-shared-first-is-the-note', adds().length === 2 && adds()[0].parent_id === undefined && !!adds()[0].row_snapshot && adds()[1].parent_id === S.notes[0].ID && asked === 2, JSON.stringify(adds().map(function (q) { return q.parent_id; })) + ' asked ' + asked);
    // written by someone else a moment ago; deleted a moment ago
    await shared(0); await pick([F('IRB-7.pdf')]); var once = 0; S.fail = function (q) { if (q.action === 'add' && !once++) { S.notes.push(mkNote({ ID: 77, SCOPE: 'row', ROW_KEY: 'IRB-7', CREATED_BY: 'lee', NOTE_TEXT: 'first' })); } return null; }; await add();
    ok('AS-shared-written-meanwhile', adds().length === 2 && adds()[0].parent_id === undefined && adds()[1].parent_id === '77' && form() === 'none' && errs() === '', JSON.stringify(adds().map(function (q) { return q.parent_id; })) + errs());
    await shared(1); S.notes[0].SCOPE = 'row'; S.notes[0].ROW_KEY = 'IRB-7'; await pick([F('IRB-7.pdf')]); once = 0; S.fail = function (q) { if (q.action === 'add' && !once++) S.notes = []; return null; }; await add();
    ok('AS-shared-deleted-meanwhile', adds().length === 2 && adds()[0].parent_id === '1' && adds()[1].parent_id === undefined && !!adds()[1].row_snapshot && form() === 'none', JSON.stringify(adds().map(function (q) { return q.parent_id; })) + errs());
    await shared(0); await pick([F('IRB-7.pdf')]); S.fail = function (q) { return q.action === 'add' ? { status: 409, json: { status: 'error', conflict: true, message: 'This row has its note already.', current: { ID: 5 } } } : null; }; await add();
    ok('AS-shared-not-for-ever', adds().length === 4 && err(0) === 'This row has its note already.', adds().length + ' ' + err(0));
    // its note cannot be read; the sign-in ran out as it was
    await shared(0); await pick([F('IRB-7.pdf'), F('B.pdf')]); S.rootFail = { status: 500, getResponseHeader: function () { return null; } }; await add();
    ok('AS-shared-note-unread', adds().length === 0 && /could not be read, so the file was not sent/.test(err(0)) && form() === 'IRB-7.pdf,B.pdf', adds().length + ' ' + err(0));
    S.rootFail = { status: 401, getResponseHeader: function (h) { return h === 'X-Penumbra-Auth' ? 'expired' : null; } }; await add(); ok('AS-shared-signed-out', adds().length === 0 && /sign-in has run out/.test(line()) && err(0) === '', line()); S.rootFail = null;
    // private and shared do not go together
    await shared(0); await pick([F('IRB-7.pdf')]); click('.jf-a-private'); await add(); var e1 = err(0), h1 = here(); click('.jf-a-private'); await add();
    ok('AS-shared-not-private', /The note on a row of this report is shared, so a file on one cannot be private/.test(e1) && h1 === 'jf-a-unrow@0' && adds().length === 1 && adds()[0]['private'] === undefined, e1 + ' ' + h1);
    Penumbra.journalRows.shared = sh; Penumbra.journalRows.root = rt; S.shared = false;
}
async function runAwaySend() {   // the panel closed, or the report another, while files are on their way
    await start('reader', 0, 0); await pick([F('A.pdf'), F('Bad.pdf')]); only(/Bad/, { status: 400, json: { status: 'error', message: 'Not this one.' } }); S.addLat = 3000; click('.jf-a-go'); await wait(20); T.toasts = []; await closePanel(); var quiet = T.toasts.length; await until(function () { return T.toasts.length; }, 20000); await idle();
    ok('AS-closed-meanwhile', quiet === 0 && T.toasts.length === 1 && T.toasts[0] === '\u201cA.pdf\u201d was added. \u201cBad.pdf\u201d was not added: Not this one. What is left is still in the form, on the journal\'s Files tab.', quiet + ' ' + T.toasts.join(' / '));
    await openPanel(); var l = line(); await files();
    ok('AS-opened-after-it', /\u201cBad\.pdf\u201d was not added: Not this one\./.test(l) && form() === 'Bad.pdf' && err(0) === 'Not this one.' && names1() === 'A.pdf' && go() === 'Add file', l + ' / ' + form() + ' ' + err(0) + ' ' + names1());
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); S.addLat = 4000; click('.jf-a-go'); await wait(20); await closePanel(); await openPanel(); l = line(); await files(); var g = go();
    ok('AS-opened-while-it-goes', l === 'Files are being added: see the Files tab.' && g === 'Adding 1 of 2\u2026 (off)' && form() === 'A.pdf,B.pdf', l + ' ' + g + ' ' + form());
    await until(function () { return form() === 'none'; }, 9000); await idle(); ok('AS-ends-in-the-panel-again', line() === '2 files were added.' && names1() === 'A.pdf,B.pdf', line());
    // Save as Copy while they go: they go on the report they were added on, and it is said so
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); S.addLat = 200; click('.jf-a-go'); await wait(20); T.toasts = []; window.Penumbra.journalReportId = 'rpt2'; PenumbraJournal.reset(); await until(function () { return T.toasts.length; }, 20000); await idle();
    ok('AS-copy-while-it-goes', adds().map(function (q) { return q.report_id; }).join() === 'rpt1,rpt1' && T.toasts.join() === 'In the report you had open before: 2 files were added.', adds().map(function (q) { return q.report_id; }).join() + ' ' + T.toasts.join(' / '));
}
async function runSight() {   // the file being sent is kept in sight, over the foot, with its bar - for whoever is there
    var b = $('#journalFilesBody')[0], NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8], is = function (k, el) { var r = (el || A(k)[0]).getBoundingClientRect(), q = b.getBoundingClientRect(); return r.height > 0 && r.top >= q.top - 1 && r.bottom <= $('.jf-a-foot')[0].getBoundingClientRect().top + 1; };
    var at = function (k) { return until(function () { return go() === 'Adding ' + (k + 1) + ' of 9\u2026 (off)'; }, 9000); }, seen = [], k;
    await start('editor', 0, 0, true); await pick(NINE.map(function (i) { return F('F' + i + '.pdf'); })); A(8)[0].scrollIntoView({ block: 'nearest' }); var far = is(0); S.addLat = 300; click('.jf-a-go');
    for (k = 0; k < 9; k++) { await at(k); await wait(20); seen.push(is(k) ? 1 : 0); }
    ok('AS-sent-in-sight', !far && seen.join('') === '111111111' && b.scrollTop > 100, far + ' ' + seen.join('') + ' ' + b.scrollTop); await done();
    // scrolled away from it: left where the reader is
    await start('editor', 0, 0, true); await pick(NINE.map(function (i) { return F('F' + i + '.pdf'); })); b.scrollTop = 0; S.addLat = 700; click('.jf-a-go'); await at(1); b.scrollTop = 99999; var top = function () { return Math.round(A(8)[0].getBoundingClientRect().top); }, t0 = top(), off = is(1); await at(2); await wait(600); var t1 = top();   // (a bar that comes over what is read moves nothing: the browser's own doing)
    ok('AS-scrolled-away-stays', b.scrollTop > 200 && !off && Math.abs(t1 - t0) < 2, t0 + ' ' + off + ' ' + t1); await done();
    // a big one's bar comes a moment later: it and its Cancel are over the foot too
    await start('editor', 0, 0, true); var three = [F('A.pdf'), F('B.pdf'), F('Big.pdf', 3 * 1048576), F('D.pdf'), F('E.pdf'), F('F.pdf')]; await pick(three); b.scrollTop = 0; S.addLat = 2500; only(/^[AB]/, null); click('.jf-a-go');
    await until(function () { return A(2).find('.pnb-upbar-cancel').length; }, 20000); await wait(700); var c = A(2).find('.pnb-upbar')[0];
    ok('AS-its-bar-in-sight', !!c && is(2) && is(2, c), c ? JSON.stringify([c.getBoundingClientRect().bottom, $('.jf-a-foot')[0].getBoundingClientRect().top]) : 'no bar'); await done();
    // ...also in a window too low for all of the file's boxes
    $('#journalFilesBody').css('height', '190px'); await start('editor', 0, 0, true); await pick([F('A.pdf'), F('Big.pdf', 3 * 1048576), F('C.pdf')]); await note(1, 'One line. '.repeat(90)); b.scrollTop = 0; S.addLat = 2500; click('.jf-a-go');
    await until(function () { return A(1).find('.pnb-upbar-cancel').length; }, 20000); await wait(700); c = A(1).find('.pnb-upbar')[0]; var tall = A(1)[0].offsetHeight > $('.jf-a-foot')[0].getBoundingClientRect().top - b.getBoundingClientRect().top;
    ok('AS-its-bar-in-a-low-window', tall && !!c && is(1, c), tall + ' ' + (c ? JSON.stringify([c.getBoundingClientRect().bottom, $('.jf-a-foot')[0].getBoundingClientRect().top]) : 'no bar')); await done(); $('#journalFilesBody').css('height', '');
    // the form gone: the reader is at the top of the list, where the new ones are; further down in it by then, they stay there
    var first = function () { return $('#jfLiveList .jf-item:visible').first(); };
    await start('editor', 30, 0, true); await pick(NINE.map(function (i) { return F('F' + i + '.pdf'); })); S.addLat = 60; click('.jf-a-go'); await at(8); var low = b.scrollTop; await done(); await wait(100);
    ok('AS-the-new-ones-in-sight', low > 100 && b.scrollTop === 0 && form() === 'none' && /F8\.pdf/.test(first().text()) && first()[0].getBoundingClientRect().bottom < b.getBoundingClientRect().bottom, [low, b.scrollTop, form(), first().text().slice(0, 60)].join(' / '));
    await start('editor', 30, 0, true); await pick(NINE.map(function (i) { return F('F' + i + '.pdf'); })); S.addLat = 100; click('.jf-a-go'); await at(1); b.scrollTop = 99999; await done(); await wait(100);
    ok('AS-down-in-the-list-stays', form() === 'none' && b.scrollTop > 400, form() + ' ' + b.scrollTop);
    // stopped: what is left is in sight
    await start('editor', 30, 0, true); await pick(NINE.map(function (i) { return F('F' + i + '.pdf'); })); S.addLat = 200; click('.jf-a-go'); await at(4); click('.jf-a-cancel'); await done(); await wait(100);
    ok('AS-stopped-what-is-left-in-sight', form() === 'F5.pdf,F6.pdf,F7.pdf,F8.pdf' && is(0), form() + ' ' + b.scrollTop);
    // one of them refused: all of it is in sight, its name and the reason; in a low window the reason
    for (k = 0; k < 2; k++) {
        if (k) b.style.height = '190px';
        await start('editor', 30, 0, true); await pick((k ? [1] : NINE).map(function (i) { return F('F' + i + '.pdf'); })); if (k) await note(0, 'One line. '.repeat(90)); only(/F1/, { status: 400, json: { status: 'error', message: 'Not this one.' } }); S.addLat = 60; b.scrollTop = 0; click('.jf-a-go'); await done(); await wait(100);
        ok(k ? 'AS-why-in-a-low-window' : 'AS-the-refused-one-and-its-name', form() === 'F1.pdf' && err(0) === 'Not this one.' && is(0, k ? A(0).find('.jf-a-err')[0] : null), [form(), err(0), b.scrollTop, Math.round(A(0)[0].getBoundingClientRect().top - b.getBoundingClientRect().top)].join(' '));
    }
    b.style.height = '';
}
runAll([runWrong, runGoes, runRefused, runStop, runLost, runTwins, runShared, runAwaySend, runSight]);
