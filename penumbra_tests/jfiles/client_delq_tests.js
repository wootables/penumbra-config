// delwords (2026-12-20): the delete question names how long a deleted note's files are kept - Deleted files' days, or to
// the end of a keep period that is later (each note's ATTACH_KEEP, the latest of the files going), in the server's words
// (test_jfiles.php KP-del-says-until, -for-good, -several); a private thread's file kept by its keep period too, listed
// to administrators only; and the question before a file-only note is taken away from a row (.pnb-sharednote-filedel).
//   py -3 client_delq.py [--app <app dir>]
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (cond ? '' : '  ' + String(detail === undefined ? '' : detail).replace(/\s+/g, ' ').slice(0, 500)));
}
function day(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function nm(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
function note(id, o) { var n = { ID: String(id), PARENT_ID: null, CREATED_BY: 'kim', NOTE_TEXT: 'note ' + id, IS_PRIVATE: '0' }; for (var k in (o || {})) n[k] = o[k]; return n; }
var FAR = '2031-03-01', FG = '9999-12-31';
var ONE = 'Delete this note? A copy of its text is kept in the audit log.';
var PRIV1 = 'Delete this private note? No copy of its text is kept in the audit log.';
var SV_UNTIL = ' kept in Deleted files, on the journal\'s Files tab, until Mar 1, 2031, when its keep period ends.';   // the server's (KP-del-says-until)
var SV_GOOD = ' kept in Deleted files, on the journal\'s Files tab, for good: its keep period has no end.';            // (KP-del-says-for-good)
var SV_SEV = ' kept in Deleted files, on the journal\'s Files tab, for 30 days or to the end of their keep periods, whichever is later.';   // (KP-del-says-several)
var ADMIN1 = ' Only administrators see it there, and no one can open it: a private thread\'s files cannot be restored.';
function days30(name) { return ' Its file "' + name + '" is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it with its note.'; }
try {
    var Q = window.Penumbra.journalDeleteQuestion, q;
    // ---- a public note: its file kept to the end of its keep period, when that is later than the 30 days
    q = Q([note(1, { ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-one-long', q === ONE + ' Its file "cert.pdf" is' + SV_UNTIL + ' You can restore it with its note there.', q);
    q = Q([note(1, { ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FG })], '1');
    ok('D-one-for-good', q === ONE + ' Its file "cert.pdf" is' + SV_GOOD + ' You can restore it with its note there.', q);
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: day(30) })], '1');
    ok('D-one-at-30', q === ONE + days30('a.pdf'), q);   // the 30 days' own last day: the days say it
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: day(31) })], '1');
    ok('D-one-past-30', q === ONE + ' Its file "a.pdf" is kept in Deleted files, on the journal\'s Files tab, until ' + nm(day(31)) + ', when its keep period ends. You can restore it with its note there.', q);
    q = Q([note(1, { ATTACH_NAME: 'a.pdf' })], '1');
    ok('D-one-none', q === ONE + days30('a.pdf'), q);
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: '2020-01-01' })], '1');
    ok('D-one-over', q === ONE + days30('a.pdf'), q);
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: '2031-3-1' })], '1');
    ok('D-one-junk', q === ONE + days30('a.pdf'), q);
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: null })], '1');
    ok('D-one-null', q === ONE + days30('a.pdf'), q);
    q = Q([note(1, { ATTACH_NAME: 'sep.pdf', ATTACH_KEEP: '2030-09-07' })], '1');
    ok('D-one-month-name', q.indexOf(' until Sep 7, 2030, when its keep period ends.') > 0, q);
    // a thread: the latest date of the root's and its replies' files - several files, the server's words for several
    q = Q([note(1, { ATTACH_NAME: 'r.pdf', ATTACH_KEEP: day(10) }), note(2, { PARENT_ID: '1', ATTACH_NAME: 'x.pdf', ATTACH_KEEP: FAR, CREATED_BY: 'zed' }), note(3, { PARENT_ID: '1' })], '1');
    ok('D-thread-several', q === 'Delete this note and its 2 replies (1 of them by other people)? The whole thread is deleted. A copy of each note\'s text is kept in the audit log.'
        + ' Its 2 files are' + SV_SEV + ' You can restore them with their notes there.', q);
    q = Q([note(1, { ATTACH_NAME: 'r.pdf', ATTACH_KEEP: FAR }), note(2, { PARENT_ID: '1', ATTACH_NAME: 'x.pdf' })], '1');
    ok('D-root-date', q.indexOf(' Its 2 files are' + SV_SEV) > 0, q);
    q = Q([note(1), note(2, { PARENT_ID: '1', ATTACH_NAME: 'x.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-reply-only-file', q === 'Delete this note and its 1 reply? The whole thread is deleted. A copy of each note\'s text is kept in the audit log. Its file "x.pdf" is' + SV_UNTIL
        + ' You can restore it with its note there.', q);
    q = Q([note(1), note(2, { PARENT_ID: '1', ATTACH_NAME: 'x.pdf', ATTACH_KEEP: day(40) }), note(3, { PARENT_ID: '1', ATTACH_NAME: 'y.pdf', ATTACH_KEEP: day(5) })], '1');
    ok('D-replies-max', q.indexOf(' Its 2 files are' + SV_SEV) > 0, q);
    q = Q([note(1), note(2, { PARENT_ID: '1', ATTACH_NAME: 'x.pdf', ATTACH_KEEP: day(5) }), note(3, { PARENT_ID: '1', ATTACH_NAME: 'y.pdf', ATTACH_KEEP: day(6) })], '1');
    ok('D-replies-short', q.indexOf(' Its 2 files are kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore them with their notes.') > 0, q);
    // another thread's file is not this delete's
    q = Q([note(1, { ATTACH_NAME: 'a.pdf' }), note(5, { ATTACH_NAME: 'b.pdf', ATTACH_KEEP: FAR }), note(6, { PARENT_ID: '5', ATTACH_NAME: 'c.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-other-thread', q === ONE + days30('a.pdf'), q);
    q = Q([note(1, { ATTACH_KEEP: FAR })], '1');
    ok('D-no-file', q === ONE, q);
    // the days are the store's: 45 days moves the line
    _jFilesKept = 45;
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: day(40) })], '1');
    var q2 = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: day(46) })], '1');
    ok('D-days-45', q === ONE + ' Its file "a.pdf" is kept in Deleted files for 45 days (the journal\'s Files tab), where you can restore it with its note.'
        && q2.indexOf(' until ' + nm(day(46)) + ', when its keep period ends.') > 0, q + ' | ' + q2);
    _jFilesKept = 0;   // no file store: nothing is kept, whatever the date
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-store-off', q === ONE + ' Its file "a.pdf" is deleted for good: no copy of a file is kept.', q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-priv-store-off', q === PRIV1 + ' Its file "p.pdf" is deleted for good: no copy of a file is kept.', q);
    _jFilesKept = 30;

    // ---- a private thread's file: deleted with it, unless its keep period keeps it - to its last day
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-priv-long', q === PRIV1 + ' Its file "p.pdf" stays in Deleted files until Mar 1, 2031, when its keep period ends.' + ADMIN1, q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: FG })], '1');
    ok('D-priv-for-good', q === PRIV1 + ' Its file "p.pdf" stays in Deleted files for good: its keep period has no end.' + ADMIN1, q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: day(0) })], '1');
    ok('D-priv-last-day', q === PRIV1 + ' Its file "p.pdf" stays in Deleted files for 30 days: its keep period has not ended.' + ADMIN1, q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: day(30) })], '1');
    ok('D-priv-at-30', q === PRIV1 + ' Its file "p.pdf" stays in Deleted files for 30 days: its keep period has not ended.' + ADMIN1, q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: day(31) })], '1');
    ok('D-priv-past-30', q === PRIV1 + ' Its file "p.pdf" stays in Deleted files until ' + nm(day(31)) + ', when its keep period ends.' + ADMIN1, q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf', ATTACH_KEEP: day(-1) })], '1');
    ok('D-priv-over', q === PRIV1 + ' Its file "p.pdf" is deleted with it: a private thread\'s files cannot be restored.', q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'p.pdf' })], '1');
    ok('D-priv-none', q === PRIV1 + ' Its file "p.pdf" is deleted with it: a private thread\'s files cannot be restored.', q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'a.pdf' }), note(2, { PARENT_ID: '1', IS_PRIVATE: '1', ATTACH_NAME: 'b.pdf', ATTACH_KEEP: FAR })], '1');
    ok('D-priv-several', q === 'Delete this note and its 1 reply? The whole thread is deleted. It is private, so no copy of its text is kept in the audit log.'
        + ' Its 2 files go with it, but any still within its keep period stays in Deleted files for 30 days or to the end of that period, whichever is later.'
        + ' Only administrators see them there, and no one can open them: a private thread\'s files cannot be restored.', q);
    q = Q([note(1, { IS_PRIVATE: '1', ATTACH_NAME: 'a.pdf', ATTACH_KEEP: '2020-01-01' }), note(2, { PARENT_ID: '1', IS_PRIVATE: '1', ATTACH_NAME: 'b.pdf' })], '1');
    ok('D-priv-several-none', q === 'Delete this note and its 1 reply? The whole thread is deleted. It is private, so no copy of its text is kept in the audit log.'
        + ' Its 2 files are deleted with it: a private thread\'s files cannot be restored.', q);
    // a public root with a private reply: the thread is private, as the server reads it
    q = Q([note(1, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: FAR }), note(2, { PARENT_ID: '1', IS_PRIVATE: '1' })], '1');
    ok('D-priv-by-reply', q === 'Delete this note and its 1 reply? The whole thread is deleted. It is private, so no copy of its text is kept in the audit log.'
        + ' Its file "a.pdf" stays in Deleted files until Mar 1, 2031, when its keep period ends.' + ADMIN1, q);

    // ---- a file-only note taken away from a row
    var box = document.getElementById('box'), span = box.querySelector('.pnb-sharednote-file');
    function fileDel(key, id, answer) {
        T.confirms = []; T.ajax = []; T.refreshed = []; T.answer = !!answer;
        box.setAttribute('data-pvn-key', key); span.setAttribute('data-note-id', id);
        var b = box.querySelector('.pnb-sharednote-filedel'); b.disabled = false;
        $(b).trigger('click');
        return T.confirms.length ? T.confirms[0] : '(no question)';
    }
    var FQ = 'Remove "cert.pdf" from this row?';
    T.rows = { k1: [note(10, { NOTE_TEXT: 'root' }), note(11, { PARENT_ID: '10', NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k1', '11');
    ok('F-long', q === FQ + ' It is' + SV_UNTIL + ' You can restore it there.' && T.ajax.length === 0, q);
    T.rows.k1[1].ATTACH_KEEP = FG; q = fileDel('k1', '11');
    ok('F-for-good', q === FQ + ' It is' + SV_GOOD + ' You can restore it there.', q);
    T.rows.k1[1].ATTACH_KEEP = day(30); q = fileDel('k1', '11');
    ok('F-at-30', q === FQ + ' It is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it.', q);
    delete T.rows.k1[1].ATTACH_KEEP; q = fileDel('k1', '11');
    ok('F-30-days', q === FQ + ' It is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it.', q);
    // the note the button is on, by its ID - not the row's other file
    T.rows = { k1: [note(10, { NOTE_TEXT: 'root' }), note(12, { PARENT_ID: '10', NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf' }), note(11, { PARENT_ID: '10', NOTE_TEXT: '', ATTACH_NAME: 'b.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k1', '12');
    ok('F-id-match', q === FQ + ' It is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it.', q);
    // the box's own row
    T.rows = { k1: [], k2: [note(11, { NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k2', '11');
    ok('F-box-row', q === FQ + ' It is' + SV_UNTIL + ' You can restore it there.', q);
    q = fileDel('k1', '11');
    ok('F-unknown-note', q === FQ + ' It is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it.', q);
    // a private thread's: deleted for good, unless its keep period keeps it
    T.rows = { k1: [note(10, { NOTE_TEXT: 'root', IS_PRIVATE: '1' }), note(11, { PARENT_ID: '10', NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k1', '11');
    ok('F-priv-kept', q === FQ + ' It stays in Deleted files until Mar 1, 2031, when its keep period ends.' + ADMIN1, q);
    T.rows = { k1: [note(10, { NOTE_TEXT: 'root' }), note(11, { PARENT_ID: '10', NOTE_TEXT: '', IS_PRIVATE: '1', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: day(0) })] };
    q = fileDel('k1', '11');
    ok('F-priv-own', q === FQ + ' It stays in Deleted files for 30 days: its keep period has not ended.' + ADMIN1, q);
    T.rows = { k1: [note(10, { NOTE_TEXT: 'root', IS_PRIVATE: '1' }), note(11, { PARENT_ID: '10', NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf' })] };
    q = fileDel('k1', '11');
    ok('F-priv-none', q === FQ + ' The file is deleted for good: a private thread\'s files cannot be restored.', q);
    _jFilesKept = 0;
    T.rows = { k1: [note(11, { NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k1', '11');
    ok('F-store-off', q === FQ + ' The file is deleted for good: no copy of a file is kept.', q);
    _jFilesKept = 30;
    // a yes sends the delete, for the note on the button; then the row's card is read again
    T.rows = { k1: [note(11, { NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf', ATTACH_KEEP: FAR })] };
    q = fileDel('k1', '11', true);
    var sent = T.ajax.length === 1 ? JSON.parse(T.ajax[0].data) : null;
    ok('F-sends', !!sent && sent.action === 'delete' && String(sent.note_id) === '11' && T.refreshed.length === 1 && T.refreshed[0][0] === 'k1' && T.refreshed[0][1] === 'row', JSON.stringify([sent, T.refreshed]));
    q = fileDel('k1', '11', false);
    ok('F-no-sends-nothing', T.ajax.length === 0 && T.refreshed.length === 0, JSON.stringify(T.ajax));
    // ---- S: a card opened takes its row's notes as read again only when rowNotesSig says they changed: a moved keep-until
    // date must be a change, or the card's delete question names the old one
    var S = window.__rowNotesSig, sa = [note(31, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: FAR }), note(32)];
    ok('S-sig-keep-moved', S(sa) !== S([note(31, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: '2035-01-01' }), note(32)]), S(sa));
    ok('S-sig-keep-gone', S(sa) !== S([note(31, { ATTACH_NAME: 'a.pdf' }), note(32)]), S(sa));
    ok('S-sig-same', S(sa) === S([note(31, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: FAR }), note(32)]) && S(sa) !== S([note(31, { ATTACH_NAME: 'a.pdf', ATTACH_KEEP: FAR })]), S(sa));
    // ---- (2026-12-23, fsweep) a file with replies, one the server would refuse, a refusal, the row's note gone with it
    function sentOf() { return T.ajax.length === 1 ? JSON.parse(T.ajax[0].data) : null; }
    function said() { return $('#box').children('.journal-rownote-status').text(); }
    T.rows = { k1: [note(11, { NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf' }), note(12, { PARENT_ID: '11', CREATED_BY: 'pat' }), note(13, { PARENT_ID: '11', CREATED_BY: 'pat' }), note(14)] };
    penumbra_vars.canEditReport = true;
    q = fileDel('k1', '11', true); sent = sentOf();
    ok('FS-del-replies', q === 'The note with "cert.pdf" has 2 replies, whose text this card does not show (the Journal panel does).\n\n'
        + 'Delete this note and its 2 replies (all written by other people)? The whole thread is deleted. A copy of each note\'s text is kept in the audit log.' + days30('cert.pdf'), q);
    ok('FS-del-reply-ids', !!sent && JSON.stringify((sent.reply_ids || []).map(String)) === '["12","13"]', JSON.stringify(sent));
    T.rows.k1 = [T.rows.k1[0], T.rows.k1[1]]; q = fileDel('k1', '11', false);
    ok('FS-del-one-reply', q.indexOf('The note with "cert.pdf" has a reply, whose text this card does not show') === 0 && T.ajax.length === 0, q);
    T.rows.k1 = [T.rows.k1[0], note(14)]; q = fileDel('k1', '11', true); sent = sentOf();
    ok('FS-del-none', q === FQ + ' It is kept in Deleted files for 30 days (the journal\'s Files tab), where you can restore it.' && !!sent && Array.isArray(sent.reply_ids) && !sent.reply_ids.length, JSON.stringify([q, sent]));
    // neither editor nor administrator: a file somebody else answered is not asked about
    penumbra_vars.canEditReport = false; window._penumbraJournalNotesMode = 'shared';
    T.rows = { k1: [note(11, { SCOPE: 'row', NOTE_TEXT: '', ATTACH_NAME: 'cert.pdf' }), note(12, { SCOPE: 'row', PARENT_ID: '11', CREATED_BY: 'pat' })] };
    q = fileDel('k1', '11', true);
    ok('FS-del-bar', q === '(no question)' && T.ajax.length === 0 && said() === 'Other people answered this file\'s note, so only the report\'s owner or editors can remove it.', JSON.stringify([q, T.ajax.length, said()]));
    T.rows.k1.pop(); q = fileDel('k1', '11', false);
    ok('FS-del-own', q.indexOf(FQ) === 0, q);
    // refused, or no answer: said, the x usable again, the row read again
    T.alerts = []; T.fail = { status: 409 }; fileDel('k1', '11', true);
    ok('FS-del-fail', T.alerts.length === 1 && T.alerts[0] === 'Could not remove the file.' && !box.querySelector('.pnb-sharednote-filedel').disabled && T.refreshed.length === 1, JSON.stringify([T.alerts, T.refreshed]));
    T.fail = null; T.alerts = []; T.resp = { status: 'error', message: 'It is on hold.' }; fileDel('k1', '11', true);
    ok('FS-del-said', T.alerts.length === 1 && T.alerts[0] === 'It is on hold.' && !box.querySelector('.pnb-sharednote-filedel').disabled, JSON.stringify(T.alerts));
    // the row's note went with its last file: an edit open on it, and a kept one, start as a first note
    T.resp = { status: 'success', also_deleted: [10] }; box._snId = '10'; box._snBase = ''; _snDrafts['row|k1'] = { html: 'x', id: '10', base: '' }; _snDrafts['row|k2'] = { html: 'x', id: '20', base: '' };
    fileDel('k1', '11', true);
    ok('FS-del-also', box._snId === null && box._snBase === null && _snDrafts['row|k1'].id === null && _snDrafts['row|k1'].base === null && _snDrafts['row|k2'].id === '20', JSON.stringify([box._snId, _snDrafts]));
    T.resp = { status: 'success' }; box._snId = '10'; box._snBase = ''; fileDel('k1', '11', true);
    ok('FS-del-stays', box._snId === '10' && box._snBase === '', JSON.stringify([box._snId, box._snBase]));
    T.resp = null; box._snId = null; window._penumbraJournalNotesMode = '';
    // a reply of a thread that is private through another of its notes
    q = Q([note(1), note(2, { PARENT_ID: '1' }), note(3, { PARENT_ID: '1', IS_PRIVATE: '1', CREATED_BY: 'pat' })], '2');
    ok('FS-priv-thread', q === PRIV1, q);
    // a new version of a file may keep its name: its size, its checksum or its number tell
    var S2 = window.__rowNotesSig, f0 = { ATTACH_NAME: 'a.pdf', ATTACH_SIZE: 10, ATTACH_SHA256: 'aa', ATTACH_FILE_ID: 5 };
    ['ATTACH_SIZE', 'ATTACH_SHA256', 'ATTACH_FILE_ID'].forEach(function (c) { var o = {}; o[c] = c === 'ATTACH_SHA256' ? 'bb' : 77; ok('FS-sig-' + c.slice(7).toLowerCase(), S2([note(31, f0)]) !== S2([note(31, $.extend({}, f0, o))]) && S2([note(31, f0)]) === S2([note(31, f0)]), S2([note(31, f0)])); });
} catch (e) {
    ok('E-threw', false, e && e.stack ? e.stack : String(e));
}
document.getElementById('out').textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
