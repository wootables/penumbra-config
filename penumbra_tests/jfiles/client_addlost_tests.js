// (2026-12-26, addfiles) "Add files" on the Files tab: a file whose post got no answer. It may be there, or come a while later: it is not there twice, not taken
// for another one, not sent again while the server can still be at it, and not called missing while it may be there.
//   py -3 client_add.py --tests client_addlost_tests.js [--app <app dir>]      (much of it is waiting: minutes of the page's own time)
async function runLost() {   // a post that got no answer: the file may be there, or come a moment later
    var a, b, l, n, k, got = [];
    await start('reader', 1, 0); await pick([F('A.pdf', 1111)]); lose(/A/, 3000); T.ajax = []; await add();
    ok('AX-lost', err(0) === NOTIN && line() === 'No answer came back for \u201cA.pdf\u201d: see under it.' && kind() === 'error' && acts('list').length === 2 && form() === 'A.pdf', [err(0), line(), kind(), acts('list').length].join(' / '));
    await wait(3000); T.ajax = []; await add();
    ok('AX-lost-then-found', adds().length === 0 && there('A.pdf') === 1 && form() === 'none' && line() === '\u201cA.pdf\u201d was added.' && names1() === 'A.pdf,Doc 1.pdf', [adds().length, there('A.pdf'), form(), line(), names1()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); T.ajax = []; await add();
    ok('AX-lost-then-sent', adds().length === 1 && T.ajax[0].action === 'list' && there('A.pdf') === 1 && form() === 'none' && line() === '\u201cA.pdf\u201d was added.', [adds().length, T.ajax[0].action, there('A.pdf'), form(), line()].join(' / '));
    // it is there after all, but the reader changed something since: neither sent again unasked, nor taken for what stands in the form now
    var CH = { note: function () { return note(0, 'new words'); }, row: function () { return takeRow(0, 'irb-7'); }, 'private': function () { click('.jf-a-private'); }, type: function () { return type(0, 'Budget'); }, date: function () { return day(0, 'date', '12/3/2026'); }, expiry: function () { return day(0, 'exp', '12/3/2027'); } };
    for (k in CH) { await start('editor', 0, 0, T4); await pick([F('A.pdf')]); lose(/A/, 3000); await add(); await wait(3000); await CH[k](); T.ajax = []; await add(); if (adds().length || there('A.pdf') !== 1 || names1() !== 'A.pdf' || form() !== 'A.pdf' || err(0) !== 'Not sent: it was added the first time after all, ' + (k === 'private' ? 'and everyone who can open the report sees it there' : 'with what stood here then') + '. Leave it out, unless you want it there a second time.' || line() !== '\u201cA.pdf\u201d was not sent again: the reason is under it.') got.push([k, adds().length, there('A.pdf'), names1(), form(), err(0), line()].join(':')); }
    ok('AX-lost-changed-since', !got.length, got.join(' / '));
    T.ajax = []; await add(); ok('AX-lost-a-second-time-if-asked', adds().length === 1 && there('A.pdf') === 2 && form() === 'none', adds().length + ' ' + there('A.pdf') + ' ' + form());
    // the look gets no answer either, twice: nothing is sent on a guess
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); var down = true; n = 0; S.fail = function (q) { if (q.action === 'add' && !n++) { addNote(q); return { net: true }; } return q.action === 'list' && down ? { net: true } : null; };
    await add(); a = err(0); l = line(); T.ajax = []; await add(); b = err(0) + adds().length; down = false; T.ajax = []; await add();
    ok('AX-lost-and-cannot-look', a === 'No answer came back, so it may have been added. Press Add again in a moment: it is looked for first.' && b === a + '0' && l.indexOf('No answer came back for \u201cA.pdf\u201d: see under it. One file was not sent.') === 0 && sentNames() === 'B.pdf' && there('A.pdf') === 1 && form() === 'none' && line() === '2 files were added.', [sentNames(), there('A.pdf'), form(), line(), l, b, a].join(' / '));
    // another file of the form with this name, size and words went in meanwhile: that is not it
    await start('reader', 0, 0); await pick([F('A.pdf', 1111), F('A.pdf', 1111, { lm: 9999 })]); n = 0; S.fail = function (q) { return q.action !== 'add' ? null : ++n === 1 ? NOT : n === 2 ? { net: true } : null; }; await add(); a = errs(); T.ajax = []; await add();
    ok('AX-lost-not-its-twin', /^Not this one\. \| No answer/.test(a) && adds().length === 2 && there('A.pdf') === 2 && form() === 'none', [a, adds().length, there('A.pdf'), form()].join(' / '));
    // Stop while it is looked for: it does not go out again, and is looked for the next time too
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); lose(/A/); await add(); T.ajax = []; click('.jf-a-go'); await wait(300); a = state(0); click('.jf-a-cancel'); await wait(20); b = state(0); await done();
    ok('AX-stop-while-looking', LOOK.test(a) && b === a && adds().length === 0 && form() === 'A.pdf,B.pdf,C.pdf' && line() === '3 files were not sent.' && errs() === NOTIN && state(0) === '', [a, b, adds().length, form(), line(), errs()].join(' / '));
    T.ajax = []; await add(); ok('AX-then-looked-for-again', T.ajax[0].action === 'list' && sentNames() === 'A.pdf,B.pdf,C.pdf' && line() === '3 files were added.', T.ajax[0].action + ' ' + sentNames() + ' ' + line());
    // the words stay while it is looked for, whatever else happens in the form
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); click('.jf-a-go'); await until(function () { return LOOK.test(state(0)); }, 3000); await pick([F('Z.pdf')]); a = state(0); await done();
    ok('AX-looking-words-stay', LOOK.test(a) && state(0) === '', a + ' / ' + state(0));
    // one refused and one without an answer, in one go; and with the panel closed
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); S.fail = function (q) { return q.action !== 'add' ? null : /A/.test(q.file_name) ? NOT : { net: true }; }; await add();
    ok('AX-refused-and-lost', line() === '\u201cA.pdf\u201d was not added: the reason is under it. No answer came back for \u201cB.pdf\u201d: see under it. One file was not sent.' && kind() === 'error', line() + ' ' + kind());
    await start('reader', 0, 0); await pick([F('B.pdf')]); lose(/B/); S.addLat = 1500; click('.jf-a-go'); await wait(20); T.toasts = []; await closePanel(); await until(function () { return T.toasts.length; }, 20000); await idle();
    ok('AX-lost-with-the-panel-closed', T.toasts.length === 1 && /^\u201cB\.pdf\u201d: No answer came back, and the file was not in the list\. Press Add again in a moment/.test(T.toasts[0]) && /What is left is still in the form/.test(T.toasts[0]), T.toasts.join(' / ')); await openPanel(); await files();
    // the sign-in ran out by then: it is still looked for after that
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/, 3000); await add(); await wait(3000); S.fail = function (q) { return q.action === 'list' ? OUTX : null; }; T.ajax = []; await add(); a = line(); S.fail = null; await add();
    ok('AX-lost-signed-out', adds().length === 0 && a === 'Not finished: your sign-in has run out. Sign in again, then press Add.' && there('A.pdf') === 1 && form() === 'none', [adds().length, a, there('A.pdf'), form()].join(' / '));
}
async function runLostElsewhere() {   // the file that got no answer is one on its own row, with its name; and nothing untrue is said of one that may be there
    var a, b, k, t, got = [], keep, copy;
    var put = function (o) { S.notes.push(mkNote($.extend({ ID: ++S.seq, CREATED_BY: 'me', AUTHOR_NAME: 'Me', NOTE_TEXT: '', ATTACH_NAME: 'A.pdf', ATTACH_SIZE: '1111', ATTACH_FILE_ID: String(70000 + S.seq), CREATED_AT: utcNow() }, o))); };   // the reader puts a file there another way
    var ELSE = { 'another row': ['irb-7', { SCOPE: 'row', ROW_KEY: 'PRJ-501' }], 'the report': ['irb-7', {}], 'a row': ['', { SCOPE: 'row', ROW_KEY: 'IRB-7' }], 'another name': ['irb-7', { SCOPE: 'row', ROW_KEY: 'IRB-7', ATTACH_NAME: 'Quite another.pdf' }], 'a longer name': ['irb-7', { SCOPE: 'row', ROW_KEY: 'IRB-7', ATTACH_NAME: 'A 2.pdf' }], 'a name with an end': ['irb-7', { SCOPE: 'row', ROW_KEY: 'IRB-7', ATTACH_NAME: '.pdf' }], 'a name in another script': ['irb-7', { SCOPE: 'row', ROW_KEY: 'IRB-7', ATTACH_NAME: '\u8a08\u753b\u66f8.pdf' }, '\u540c\u610f\u66f8.pdf'] };
    for (k in ELSE) {
        await start('reader', 0, 0); await pick([F(ELSE[k][2] || 'A.pdf', 1111)]); if (ELSE[k][0]) await takeRow(0, ELSE[k][0]); lose(/pdf/); await add(); put(ELSE[k][1]); T.ajax = []; await add();
        if (adds().length !== 1 || form() !== 'none' || (adds()[0].row_key || '') !== (ELSE[k][0] ? 'IRB-7' : '')) got.push([k, adds().length, form(), line()].join(':'));
    }
    ok('AX-lost-not-the-one-elsewhere', !got.length, got.join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); await takeRow(0, 'irb-7'); lose(/A/, 3000); await add(); await wait(3000); T.ajax = []; T.rowChanged = 0; await add();
    ok('AX-lost-found-on-its-row', adds().length === 0 && form() === 'none' && line() === '\u201cA.pdf\u201d was added to the row IRB-7.' && T.rowChanged > 0, [adds().length, form(), line(), T.rowChanged].join(' / '));
    // the server keeps a name in its own way: signs taken out, the end its kind has, a long one cut; and a reply without its row's key
    var long = new Array(24).join('A long name '), KEPT = [['Scan 5.jpeg', 'Scan 5.png', 'image/jpeg'], ['Consent v1.2.pdf.', 'Consent v1.2.pdf'], [long + '.pdf', long.slice(0, 196) + '.pdf'], ['A\u202eb.pdf', 'Ab.pdf'], ['__.pdf', '__.pdf'], ['Consent v1.2', 'Consent v1.2.pdf'], ['a\\b/c.PDF', 'a b c.PDF'], ['\u540c\u610f\u66f8 (2).pdf', '\u540c\u610f\u66f8 (2).pdf']], i; got = [];
    for (i = 0; i < KEPT.length; i++) {
        await start('reader', 0, 0); await pick([F(KEPT[i][0], 1000, { type: KEPT[i][2] })]); a = form(); S.fail = function (q) { if (q.action !== 'add') return null; addNote($.extend({}, q, { file_name: KEPT[i][1] })); S.fail = function (x) { if (x.action !== 'list') return null; S.fail = null; return { net: true }; }; return { net: true }; };
        await add(); b = err(0); T.ajax = []; await add(); if (a !== KEPT[i][0] || !/^No answer came back, so/.test(b) || adds().length || form() !== 'none') got.push([KEPT[i][0].slice(0, 20), a.slice(0, 20), b.slice(0, 40), adds().length, form().slice(0, 20)].join(':'));
    }
    ok('AX-lost-found-by-the-name-kept', !got.length, got.join(' / '));
    var sh = Penumbra.journalRows.shared, rt = Penumbra.journalRows.root;
    await start('reader', 0, 0); put({ SCOPE: 'row', ROW_KEY: 'IRB-7', ATTACH_NAME: null, ATTACH_SIZE: null, ATTACH_FILE_ID: null, NOTE_TEXT: 'The row\u2019s note' }); k = String(S.seq); S.shared = true; Penumbra.journalRows.shared = function () { return true; }; Penumbra.journalRows.root = function () { return $.Deferred().resolve(k).promise(); };
    await window.PenumbraJournal.reload(); await wait(80); await pick([F('A.pdf')]); await takeRow(0, 'irb-7'); S.fail = function (q) { if (q.action !== 'add') return null; addNote(q); S.notes[S.notes.length - 1].ROW_KEY = null; S.fail = function (x) { if (x.action !== 'list') return null; S.fail = null; return { net: true }; }; return { net: true }; };
    await add(); a = adds().map(function (q) { return q.parent_id; }).join(); T.ajax = []; await add(); S.shared = false; Penumbra.journalRows.shared = sh; Penumbra.journalRows.root = rt;
    ok('AX-lost-reply-found-by-its-thread', a === k && adds().length === 0 && form() === 'none', [a, k, adds().length, form(), line()].join(' / '));
    // Save as Copy since: it is not looked for in the first report, and the copy gets it
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/, 3000); await add(); await wait(3000); keep = S.notes; copy = []; S.fail = function (q) { if (q.action === 'list' || q.action === 'add') S.notes = q.report_id === 'rpt1' ? keep : copy; return null; };
    window.Penumbra.journalReportId = 'rpt2'; PenumbraJournal.reset(); await files(); await wait(200); a = errs(); T.ajax = []; await add();
    ok('AX-lost-then-a-copy', a === '' && adds().length === 1 && adds()[0].report_id === 'rpt2' && copy.length === 1 && form() === 'none', [a, adds().length, copy.length, form(), line()].join(' / '));
    // ...the copy made while they go: what is on its way ends in the first report, and one without an answer goes to the copy the next time
    var copyNow = async function () { keep = S.notes; copy = []; var f0 = S.fail; S.fail = function (q) { if (q.action === 'list' || q.action === 'add') S.notes = q.report_id === 'rpt1' ? keep : copy; return f0 ? f0(q) : null; }; window.Penumbra.journalReportId = 'rpt2'; PenumbraJournal.reset(); await files(); await wait(200); };
    await start('reader', 0, 0); await pick([F('A.pdf')]); S.addLat = 1500; lose(/A/); click('.jf-a-go'); await wait(100); await copyNow(); await done(); S.addLat = 20; T.ajax = []; await add();
    ok('AX-lost-while-the-copy-was-made', adds().length === 1 && adds()[0].report_id === 'rpt2' && acts('list').every(function (q) { return q.report_id === 'rpt2'; }) && copy.length === 1 && form() === 'none', [adds().length, acts('list').map(function (q) { return q.report_id; }).join(), copy.length, form()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); T.ajax = []; click('.jf-a-go'); await wait(300); await copyNow(); await done();
    ok('AX-copy-while-it-is-looked-for', adds().length === 1 && adds()[0].report_id === 'rpt1' && copy.length === 0 && keep.length === 1 && form() === 'none', [adds().length, copy.length, keep.length, form(), errs()].join(' / '));
    // taken out of the form, or the panel closed: it may be there, and the list says so
    var MAY = 'No answer came back for it, so it may have been added.';
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/, 3000); await add(); await wait(3000); click('.jf-a-cancel'); a = line(); await wait(150); b = line() + ' ' + names1(); click('.jf-a-undo'); await wait(50); T.ajax = []; await add();
    ok('AX-lost-then-cancelled', a === '\u201cA.pdf\u201d was taken out of the form. ' + MAY + ' Undo' && b === a + ' A.pdf' && adds().length === 0 && form() === 'none', [a, b, adds().length, form()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); lose(/A/); await add(); click('.jf-a-cancel'); a = line();
    ok('AX-lost-and-another-cancelled', a === '2 files were taken out of the form. No answer came back for \u201cA.pdf\u201d, so it may have been added. Undo', a);
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); lose(/A/, 3000); await add(); await wait(3000); click(A(0).find('.jf-a-x')); a = line(); await wait(150);
    ok('AX-lost-then-left-out', a === '\u201cA.pdf\u201d is out of the form. ' + MAY && line() === a && names1() === 'A.pdf' && form() === 'B.pdf', [a, line(), names1(), form()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); click(A(0).find('.jf-a-x')); a = line(); ok('AX-left-out-says-nothing-of-it', !a && $('#jfAnnounce').text() === 'A.pdf is left out.', a + ' ' + $('#jfAnnounce').text());
    await start('reader', 0, 0); await pick([F('X.pdf'), F('A.pdf')]); k = 0; S.fail = function (q) { if (q.action !== 'add') return null; if (/X/.test(q.file_name)) return NOT; if (k++) return null; setTimeout(function () { addNote(q); }, 3000); return { net: true }; }; await add(); await wait(3000); S.addLat = 1500; click('.jf-a-go'); await wait(100); click(A(1).find('.jf-a-x')); a = line(); await done();
    ok('AX-lost-left-out-while-others-go', a === '\u201cA.pdf\u201d is out of the form. ' + MAY && names1() === 'A.pdf' && form() === 'X.pdf' && there('A.pdf') === 1, [a, names1(), form(), there('A.pdf')].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); await wait(700); T.toasts = []; await closePanel(); a = T.toasts.join(' / '); await openPanel(); await files();
    ok('AX-lost-and-the-panel-closed', a === '\u201cA.pdf\u201d is still in the form on the journal\u2019s Files tab. ' + MAY + ' Open the journal to look.', a);
    // there after all, and changed since: its row and the button learn of it; two that stay are not both called missing
    var was = Penumbra.refreshJournalBadge, n = 0; Penumbra.refreshJournalBadge = function () { n++; };
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); await takeRow(0, 'irb-7'); k = 0; S.fail = function (q) { if (q.action !== 'add') return null; if (/B/.test(q.file_name)) return NOT; if (k++) return null; setTimeout(function () { addNote(q); }, 3000); return { net: true }; };
    await add(); await wait(3000); await note(0, 'new words'); n = 0; T.rowChanged = 0; await add(); Penumbra.refreshJournalBadge = was;
    ok('AX-there-after-all-is-told', n === 1 && T.rowChanged > 0 && line() === '2 files are still in the form: the reason is under each.' && form() === 'A.pdf,B.pdf', [n, T.rowChanged, line(), form()].join(' / '));
    a = []; click('.jf-a-cancel'); a.push(line()); click('.jf-a-undo'); await wait(30); click(A(1).find('.jf-a-x')); await wait(20); S.fail = function (q) { return q.action === 'add' ? NOT : null; }; await add(); await closePanel(); await openPanel(); await files(); await wait(700); T.toasts = []; await closePanel(); a.push(T.toasts.join(' / ')); await openPanel(); await files(); click('.jf-a-cancel'); a.push(line());
    ok('AX-there-after-all-is-not-called-missing', a.join(' | ') === '2 files were taken out of the form. Undo | \u201cA.pdf\u201d is still in the form on the journal\u2019s Files tab. Open the journal to add it. | \u201cA.pdf\u201d was taken out of the form. Undo', a.join(' | '));
    // Stop, while one alone or the last of them is looked for before it goes out again
    var stop = function () { var s = $('.jf-a-cancel'); return s.text() + ' ' + s.css('visibility') + ' ' + s.attr('aria-disabled'); };
    await start('reader', 0, 0); await pick([F('A.pdf')]); S.addLat = 400; lose(/A/); click('.jf-a-go'); await wait(100); a = stop(); await until(function () { return LOOK.test(state(0)); }, 3000); b = stop(); await done();
    T.ajax = []; S.lat = function (q) { return q.action === 'list' ? 900 : 5; }; click('.jf-a-go'); await wait(300); t = stop(); click('.jf-a-cancel'); await wait(20); t += ' > ' + stop(); await done();
    ok('AX-stop-while-one-is-looked-for', a === 'Stop hidden true' && b === 'Stop hidden true' && t === 'Stop visible false > Stopping\u2026 visible true' && adds().length === 0 && form() === 'A.pdf' && line() === '\u201cA.pdf\u201d was not sent again.', [a, b, t, adds().length, form(), line()].join(' / '));
    T.ajax = []; click('.jf-a-go'); await wait(300); $('.jf-a-cancel')[0].focus(); S.addLat = 900; await until(function () { return adds().length; }, 16000); await wait(30); a = here() + ' ' + stop(); await done();
    ok('AX-looked-for-then-sent', a === 'jf-a-go Stop hidden true' && adds().length === 1 && form() === 'none' && there('A.pdf') === 1, [a, adds().length, form(), there('A.pdf')].join(' / '));
    await start('reader', 0, 0); await pick([F('X.pdf'), F('A.pdf')]); k = 0; S.fail = function (q) { return q.action !== 'add' ? null : /X/.test(q.file_name) ? NOT : k++ ? null : { net: true }; }; await add(); T.ajax = []; S.lat = function (q) { return q.action === 'list' ? 900 : 5; }; click('.jf-a-go'); await until(function () { return LOOK.test(state(1)); }, 3000); await wait(50); a = stop(); click('.jf-a-cancel'); await done(); S.lat = 5;
    ok('AX-stop-while-the-last-is-looked-for', a === 'Stop visible false' && sentNames() === 'X.pdf' && form() === 'X.pdf,A.pdf', [a, sentNames(), form()].join(' / '));
}
async function runStill() {   // the server can still be putting the first one away: it does not go out again until that is over
    var a, b, l, t, t0, n = 0, SLOW = function (ms) { return function (q) { return q.action === 'upload_start' ? { ok: { status: 'success', token: 'ab'.repeat(16), piece_bytes: 4 * 1048576, pieces: 8 } } : q.action === 'upload_piece' ? { ok: { status: 'success' } } : q.action !== 'add' || n++ ? null : ((ms ? setTimeout(function () { addNote($.extend({}, q, { attachment: { size: 30 * 1048576 } })); }, ms) : 0), { status: 504, text: '' }); }; };
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/, 6000); await add(); T.ajax = []; click('.jf-a-go'); await wait(3000); a = state(0) + go() + adds().length; await done();
    ok('AX-still-at-it', a === 'No answer came back. Looking whether it was added\u2026Adding\u2026 (off)0' && adds().length === 0 && there('A.pdf') === 1 && form() === 'none' && line() === '\u201cA.pdf\u201d was added.' && acts('list').length < 8, [a, adds().length, there('A.pdf'), form(), line(), acts('list').length].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); t0 = Date.now(); T.ajax = []; click('.jf-a-go'); await until(function () { return adds().length; }, 30000); t = Date.now() - t0; await done();
    ok('AX-sent-again-once-that-is-over', t > 9000 && t < 13500 && adds().length === 1 && there('A.pdf') === 1 && form() === 'none', [t, adds().length, there('A.pdf'), form()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); await wait(10500); T.ajax = []; click('.jf-a-go'); t0 = Date.now(); await until(function () { return adds().length; }, 30000); t = Date.now() - t0; await done(); ok('AX-later-it-goes-at-once', t < 3000 && adds().length === 1 && there('A.pdf') === 1, t + ' ' + adds().length + ' ' + there('A.pdf') + ' ' + acts('list').length);
    // Stop meanwhile
    await start('reader', 0, 0); await pick([F('A.pdf')]); lose(/A/); await add(); T.ajax = []; click('.jf-a-go'); await wait(3000); a = $('.jf-a-cancel').text() + $('.jf-a-cancel').attr('aria-disabled'); click('.jf-a-cancel'); t0 = Date.now(); await done(); t = Date.now() - t0;
    ok('AX-stop-while-it-waits', a === 'Stopfalse' && t < 1500 && adds().length === 0 && form() === 'A.pdf' && line() === '\u201cA.pdf\u201d was not sent again.' && err(0) === NOTIN && state(0) === '' && acts('list').length === 2, [a, t, adds().length, form(), line(), err(0), acts('list').length].join(' / '));   // read by the look before it, and at the end
    // a large file is read back and put away once all of it is there, which can take the server two minutes
    await start('reader', 0, 0); await pick([big('Big.pdf', 30 * 1048576)]); S.fail = SLOW(60000); click('.jf-a-go'); await until(function () { return state(0); }, 60000); a = state(0); await done(); b = err(0); await wait(12000); T.ajax = []; click('.jf-a-go'); await wait(100); a += '|' + state(0); await until(function () { return form() === 'none'; }, 170000); await idle();
    ok('AX-still-at-a-large-one', a === LOOKS + '|' + LOOKS + ' This can take two minutes for a large file.' && b === NOTIN && acts('upload_start').length === 0 && adds().length === 0 && there('Big.pdf') === 1 && form() === 'none', [a, b, acts('upload_start').length, adds().length, there('Big.pdf'), form()].join(' / '));
    await start('reader', 0, 0); await pick([big('Big.pdf', 30 * 1048576)]); n = 0; S.fail = SLOW(0); await add(); t0 = Date.now(); T.ajax = []; click('.jf-a-go'); await until(function () { return adds().length; }, 200000); t = Date.now() - t0; await done();
    ok('AX-large-one-sent-again-in-the-end', t > 145000 && t < 160000 && acts('upload_start').length === 1 && there('Big.pdf') === 1 && form() === 'none', [t, acts('upload_start').length, there('Big.pdf'), form()].join(' / '));
}
async function runLostWords() {   // two without an answer; and what is said of one, whatever else goes on
    var a, b, l, n, was = Penumbra.refreshJournalBadge, c = 0, EXE = function () { return F('Setup.exe', 900, { type: 'application/x-msdownload' }); };
    var two = async function (names) {   // each of them lost in a run of its own, the last first
        await start('reader', 0, 0); await pick(names.map(function (x) { return F(x); })); var k = names.length;
        while (k--) { (function (last) { S.fail = function (q) { return q.action !== 'add' ? null : q.file_name === last ? { net: true } : NOT; }; })(names[k]); await add(); }
    };
    await two(['A.pdf', 'B.pdf']); a = errs(); click('.jf-a-cancel'); l = line(); click('.jf-a-undo'); await wait(30); await wait(700); T.toasts = []; await closePanel(); b = T.toasts.join(); await openPanel(); await files();
    ok('AX-two-lost-both-named', a === NOTIN + ' | ' + NOTIN && l === '2 files were taken out of the form. No answer came back for \u201cA.pdf\u201d and \u201cB.pdf\u201d, so they may have been added. Undo' && /^2 files are still in the form on the journal\u2019s Files tab\. No answer came back for \u201cA\.pdf\u201d and \u201cB\.pdf\u201d, so they may have been added\. Open the journal to look\.$/.test(b), [a, l, b].join(' / '));
    await two(['A.pdf', 'B.pdf', 'C.pdf']); click('.jf-a-cancel'); l = line(); ok('AX-three-lost', l === '3 files were taken out of the form. No answer came back for 3 of them, so they may have been added. Undo', l);
    // something is wrong with another file: nothing goes, and what is said of this one stays
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf')]); lose(/A/); await add(); await day(1, 'date', '13/45/2026'); T.ajax = []; click('.jf-a-go'); await wait(60);
    ok('AX-lost-words-stay', err(0) === NOTIN && err(1) !== '' && adds().length === 0, [err(0), err(1), adds().length].join(' / '));
    // it was meant for a row: that row and the button learn of it when it is taken out, or was taken off its row since
    Penumbra.refreshJournalBadge = function () { c++; }; var tell = function () { T.rowChanged = 0; c = 0; }, told = function () { return (T.rowChanged > 0) + ' ' + c; }, off = async function (row) { await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); if (row) await takeRow(0, 'irb-7'); lose(/A/, 3000); await add(); await wait(3000); tell(); };
    await off(true); click('.jf-a-cancel'); a = told(); await off(true); click(A(0).find('.jf-a-x')); a += ', ' + told(); await off(false); click('.jf-a-cancel'); a += ', ' + told(); await off(false); click(A(0).find('.jf-a-x')); a += ', ' + told();
    await off(true); await typeRowOff(0); tell(); S.fail = function (q) { return q.action === 'add' ? NOT : null; }; await add(); a += ', ' + told(); for (n = 0; n < 2; n++) { await start('reader', 0, 0); await pick([F('X.pdf'), F('A.pdf')]); if (!n) await takeRow(1, 'irb-7'); b = 0; S.fail = function (q) { return q.action !== 'add' ? null : /X/.test(q.file_name) || b++ ? NOT : { net: true }; }; await add(); S.addLat = 900; tell(); click('.jf-a-go'); await wait(60); click(A(1).find('.jf-a-x')); b = told(); await done(); a += ', ' + b + ' > ' + told(); } Penumbra.refreshJournalBadge = was;
    ok('AX-lost-its-row-and-the-button', a === 'true 1, true 1, false 1, false 1, true 1, false 0 > true 1, false 0 > false 1' && form() === 'X.pdf', a + ' ' + form());
    // private to begin with, and not any more: it is there as it was sent
    await start('reader', 0, 0); await pick([F('A.pdf')]); click('.jf-a-private'); lose(/A/, 3000); await add(); await wait(3000); click('.jf-a-private'); await add(); a = err(0); await start('reader', 0, 0); await pick([F('A.pdf')]); click('.jf-a-private'); lose(/A/, 3000); await add(); await wait(3000); await note(0, 'new words'); await add();
    ok('AX-lost-private-there', a === 'Not sent: it was added the first time after all, with what stood here then. Leave it out, unless you want it there a second time.' && err(0) === a && S.notes[0].IS_PRIVATE === '1', a + ' / ' + err(0));
    // "in the form already" goes with the first file that leaves the form; what was refused stays said
    var f = F('A.pdf'), g = F('B.pdf'), IN = '\u201cA.pdf\u201d is in the form already.';
    await start('reader', 0, 0); await pick([f, g]); await pick([f]); a = no(); click(A(1).find('.jf-a-x')); await wait(20); a += '|' + no(); await pick([g]); await pick([f, EXE()]); b = no(); click(A(1).find('.jf-a-x')); await wait(20); l = no();
    ok('AX-in-the-form-already-goes', a === IN + '|' && b.indexOf(IN) > 0 && /Setup\.exe/.test(b) && l === $.trim(b.replace(IN, '')), [a, b, l].join(' / '));
    await start('reader', 0, 0); await pick([f, F('Bad.pdf')]); only(/Bad/, NOT); S.addLat = 900; click('.jf-a-go'); await wait(50); await pick([f, EXE()]); a = no(); await done(); ok('AX-in-the-form-already-goes-at-the-end', a.indexOf(IN) > 0 && /Setup\.exe/.test(no()) && no().indexOf(IN) < 0 && form() === 'Bad.pdf', [a, no(), form()].join(' / '));
}
runAll([runLost, runLostElsewhere, runStill, runLostWords]);
