// (2026-12-23, fsweep) The journal panel with everything in it, through its own buttons: the order the list's answers come in, what is said when
// the list cannot be read again, a zip on its way while the panel is closed, where the keyboard is after a list was drawn again, what each kind
// of user sees, and the boxes' sizes and frames in some themes. client_panel_base.js: S the fake server, T what was sent, said and saved.
var RES = [], NP = 0, NF = 0;
function ok(id, cond, detail) { if (cond) NP++; else NF++; RES.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).replace(/\s+/g, ' ').slice(0, 300) : '')); }
function until(fn, ms) { var t = 0; return new Promise(function (res) { (function go() { if (fn()) res(true); else if ((t += 10) > (ms || 5000)) res(false); else setTimeout(go, 10); })(); }); }
function sent(a) { return acts(a).length; }
function del(note) { return { note: note, row: { file_id: +note.ATTACH_FILE_ID, name: note.ATTACH_NAME, size: +note.ATTACH_SIZE, sha256: note.ATTACH_SHA256, can_download: true, can_restore: true, deleted_by: 'me', deleted_at: '2026-12-22 08:00:00', kept_until: '2027-01-21', uploaded_by: 'me' } }; }
function user(who) { S.admin = who === 'admin'; S.editor = who !== 'reader'; penumbra_vars.isGlobalAdmin = S.admin; penumbra_vars.canEditReport = S.editor; }
// a new start: n files (ids 1.., file ids 101..), k deleted ones (file ids 9..), the panel closed and opened again on the Files tab
async function fresh(n, k, real) {
    S.fail = null; S.fetch = null; S.lat = 5; S.held = {}; S.hold = null; S.zip = null; S.zipLat = 0; S.types = []; S.notes = []; S.deleted = [];
    for (var i = 1; i <= n; i++) S.notes.push(await mkFile('Doc ' + i + '.pdf', 1000, { ID: i, fid: 100 + i, CREATED_AT: '2026-12-1' + (i % 10) + ' 10:00:00', NOTE_TEXT: 'n' + i }, !!real));
    for (i = 0; i < (k || 0); i++) S.deleted.push(del(await mkFile('Old ' + i + '.pdf', 900, { ID: 50 + i, fid: 9 + i, NOTE_TEXT: 'x' }, false)));
    await closePanel(); await openPanel(); await files(); await wait(60);
    $('#jfZipLine .jf-zip-drop').trigger('click'); $('#journalFilesBody .jf-sel-clear').trigger('click');   // the parts left of the zip before, and what was picked for it
    T.toasts = []; T.saves = []; T.fetches = []; T.confirms = [];
}
function press(el) { if (!el) return; el.focus(); HTMLElement.prototype.click.call(el); }
function at() { var a = document.activeElement; if (!a || a === document.body) return 'nowhere'; var it = $(a).closest('.jf-item'); return (a.id || a.className.replace(/journal-\S+ ?/g, '')) + (it.length ? ' of ' + (it.attr('data-note-id') || 'f' + it.attr('data-file-id')) : ''); }
function noteIds() { return $('#journalNotesList .journal-note').map(function () { return $(this).attr('data-note-id'); }).get().sort().join(','); }
function btn(sel) { var $b = $(sel).first(); return $b.length ? $b.text() + ($b.prop('disabled') ? ' (off)' : '') : 'none'; }

async function runList() {   // the list's answers out of order
    user('editor');
    await fresh(3, 0);
    var n = 0, plan = {};
    S.lat = function (q) { return q.action === 'list' ? plan[++n] || 20 : 20; };
    var seen = sent('mark_seen');
    plan = { 1: 900 };
    $('#journalNoteText').text('hello'); $('#journalPostBtn').trigger('click'); await wait(80);
    $('#journalNotesList .journal-note[data-note-id="2"] .journal-note-delete').trigger('click'); await wait(200);
    var quick = noteIds();
    await wait(1200);
    ok('FS-list-older-answer-dropped', quick === '1,3' && noteIds() === '1,3', quick + ' then ' + noteIds());
    $('#journalNotesList .journal-note[data-note-id="1"] .journal-note-delete').trigger('click'); await wait(200);   // another list: nobody asked to mark that one
    ok('FS-list-seen-once', noteIds() === '3' && sent('mark_seen') - seen === 1, (sent('mark_seen') - seen) + ' asked');
    S.notes.push(await mkFile('Doc 1.pdf', 1000, { ID: 1, fid: 101, NOTE_TEXT: 'n1' }, false));
    // an older request that fails after the newer one was drawn: nothing is said
    n = 0; plan = { 1: 500 }; var k = 0;
    S.fail = function (q) { return q.action === 'list' && ++k === 1 ? { status: 500, json: { status: 'error', message: 'x' } } : null; };
    window.PenumbraJournal.reload(); await wait(10); window.PenumbraJournal.reload(); await wait(900);
    ok('FS-list-late-failure-silent', noteIds() === '1,3' && !/Could not/.test($('#journalNotesList').text() + (line() || '')), noteIds() + ' / ' + line());
    // the newer one fails, the older good answer comes after it: that one is drawn
    n = 0; k = 0; plan = { 1: 500 }; S.notes.push(mkNote({ ID: 70, NOTE_TEXT: 'new' }));
    S.fail = function (q) { return q.action === 'list' && ++k === 2 ? { status: 500, json: { status: 'error', message: 'x' } } : null; };
    window.PenumbraJournal.reload(); await wait(10); window.PenumbraJournal.reload(); await wait(900);
    ok('FS-list-older-good-answer-stands', noteIds() === '1,3,70', noteIds() + ' / ' + line());
    // the page is another report's by now (a copy saved): its notes are not the ones asked for before
    S.fail = null; n = 0; plan = { 1: 500, 2: 1500, 3: 1500 };   // reset asks, and opening asks again
    window.PenumbraJournal.reload(); await wait(10);
    var keep = S.notes; S.notes = [mkNote({ ID: 80, NOTE_TEXT: 'of the copy' })];
    Penumbra.journalReportId = 'rptCOPY'; window.PenumbraJournal.reset(); await openPanel();
    var early = noteIds();   // the answer for the report of before is there, the copy's own is not
    await wait(1200);
    ok('FS-list-of-another-report-dropped', early === '' && noteIds() === '80', early + ' then ' + noteIds());
    Penumbra.journalReportId = 'rpt1'; S.notes = keep; S.lat = 5; window.PenumbraJournal.reset();
    // no answer as the panel opens: said, with a button that asks again; "Loading" does not stay
    await fresh(2, 0);
    var notes = function () { return vis('#journalNotesList'); }, fails = function (r) { S.fail = function (q) { return q.action === 'list' ? r : null; }; }, kind = function () { return $('#journalStatusLine').attr('data-kind'); };
    fails({ net: true }); await closePanel(); seen = sent('mark_seen'); await openPanel();
    ok('FS-list-no-answer', line() === 'Error: Could not load the journal: no answer came back. Load again' && kind() === 'error' && notes() === 'The notes could not be loaded.', line() + ' / ' + notes());
    press($('#journalStatusLine .jf-again')[0]); await wait(3);
    var asks = btn('#journalStatusLine .jf-again') + ' / ' + notes();
    await wait(60);
    ok('FS-list-load-again-fails', asks === 'Loading\u2026 / Loading\u2026' && line() === 'Error: Could not load the journal: no answer came back. Load again' && at() === 'jf-linkbtn jf-again', asks + ' then ' + line() + ' / ' + at());
    S.fail = null; press($('#journalStatusLine .jf-again')[0]); await wait(60);
    ok('FS-list-load-again', noteIds() === '1,2' && line() === null && at() === 'journalNoteText' && sent('mark_seen') === seen + 1, noteIds() + ' / ' + line() + ' / ' + at() + ' / ' + (sent('mark_seen') - seen));
    fails({ status: 500, text: 'x' }); await closePanel(); await openPanel();
    ok('FS-list-refused', line() === 'Error: Could not load the journal (HTTP 500). Load again' && notes() === 'The notes could not be loaded.', line() + ' / ' + notes());
    fails({ ok: { status: 'error', message: 'Not <now>.' } }); await closePanel(); await openPanel();
    ok('FS-list-refused-in-words', line() === 'Error: Not <now>. Load again' && notes() === 'The notes could not be loaded.', line() + ' / ' + notes());
    fails({ stop: true }); await closePanel(); await openPanel();
    ok('FS-list-stopped-on-purpose', line() === null && notes() === 'Loading\u2026', line() + ' / ' + notes());
    // a note saved, the list not read after it: both are said, and what was saved stays said once it was read
    await fresh(2, 0); $('#journalTabBtnNotes').trigger('click');
    fails({ net: true }); $('#journalNoteText').text('hello'); $('#journalPostBtn').trigger('click'); await wait(60);
    var one = line() + ' / ' + kind(), left = noteIds();
    $('#journalStatusLine .jf-again').trigger('click'); await wait(60);
    ok('FS-list-unread-after-a-note', one === 'Note saved. Could not load the journal: no answer came back. Load again / warn' && line() + ' / ' + kind() === one && left === '1,2' && noteIds() === left, one + ' then ' + line() + ' / ' + noteIds());
    S.fail = null; $('#journalStatusLine .jf-again').trigger('click'); await wait(60);
    ok('FS-list-read-after-a-note', line() === 'Note saved.' && kind() === 'success', line() + ' / ' + kind());
}
async function runUnread() {   // it worked, but the list could not be read again
    user('admin');
    var how = { '500': { status: 500, text: '<html>oops</html>' }, 'no answer': { net: true } };
    for (var h in how) {
        await fresh(2, 2);
        (function (r) { S.fail = function (q) { return q.action === 'list' ? r : null; }; })(how[h]);
        $('.jf-restore').first().trigger('click'); await wait(200);
        ok('FS-restore-list-unread (' + h + ')', /^Restored\. The list could not be read again: close the journal and open it/.test(line() || '') && btn('.jf-restore') === 'Restore', line() + ' / ' + btn('.jf-restore'));
        await fresh(2, 0);
        (function (r) { S.fail = function (q) { return q.action === 'list' ? r : null; }; })(how[h]);
        item(1).find('.jf-file-hold').trigger('click'); typeIn('.jf-file-reason', 'audit'); item(1).find('.jf-file-hold-go').trigger('click'); await wait(200);
        ok('FS-hold-list-unread (' + h + ')', /^Put on hold\. The list could not be read again/.test(line() || '') && btn(item(1).find('.jf-file-hold-go')) === 'Hold', line() + ' / ' + btn(item(1).find('.jf-file-hold-go')));
    }
    // a file restored: nothing in Deleted files works until it was read again
    await fresh(1, 3);
    S.lat = function (q) { return q.action === 'files_deleted' ? 400 : 10; };
    $('.jf-restore').first().trigger('click'); await wait(150);
    var off = $('.jf-restore').length + ' listed, ' + $('.jf-restore:enabled').length + ' on';
    ok('FS-restore-waits-for-the-list', $('.jf-restore').length > 0 && $('#jfDelWrap').find('.jf-restore, .jf-file-hold').filter(':enabled').length === 0, off);
    await wait(600);
    ok('FS-restore-works-again', $('.jf-restore:enabled').length === 2 && sent('file_restore') > 0, $('.jf-restore').length + ' listed, ' + $('.jf-restore:enabled').length + ' on');
    // ...nor are the ones of before shown again when that failed and it is asked for once more
    await fresh(1, 3);
    var tries = 0; S.fail = function (q) { return q.action === 'files_deleted' && ++tries === 1 ? { status: 500, text: 'x' } : null; };
    $('.jf-restore').first().trigger('click'); await wait(60);
    var failed = $('#jfDelWrap .jf-again').length;
    S.lat = 200; $('#jfDelWrap .jf-again').trigger('click'); await wait(20);
    var meanwhile = $('#jfDelWrap .jf-item').length + ' ' + /Loading the deleted files/.test($('#jfDelWrap').text());
    await wait(400); S.lat = 5; S.fail = null;
    ok('FS-deleted-list-of-before-gone', failed === 1 && meanwhile === '0 true' && $('.jf-restore:enabled').length === 2, failed + ' / ' + meanwhile + ' / ' + $('.jf-restore:enabled').length);
    // gone meanwhile: said, the list read again
    await fresh(1, 2);
    S.fail = function (q) { return q.action === 'file_restore' ? { status: 409, json: { status: 'error', code: 'busy', message: 'Somebody else is restoring it. Try again.' } } : null; };
    var l = sent('list');
    $('.jf-restore').first().trigger('click'); await wait(200);
    ok('FS-restore-refused-list-read', line() === 'Somebody else is restoring it. Try again.' && $('#journalStatusLine').attr('data-kind') === 'warn' && sent('list') === l + 1 && $('.jf-restore:enabled').length === 2, line() + ' / ' + (sent('list') - l) + ' / ' + $('.jf-restore:enabled').length);
    // Make private: the same, and what becomes of the thread's deleted files
    user('editor');
    await fresh(1, 0); $('#journalTabBtnNotes').trigger('click');
    var $p = function () { return $('#journalNotesList .journal-note-priv-btn').first(); }, files_hidden = 0;
    S.fail = function (q) { return q.action === 'set_private' ? { ok: { status: 'success', audience: [], files_hidden: files_hidden } } : null; };
    $p().trigger('click'); await wait(100); var a0 = line();
    files_hidden = 1; $p().trigger('click'); await wait(100); var a1 = line();
    files_hidden = 3; $p().trigger('click'); await wait(100); var a3 = line();
    ok('FS-private-deleted-files', a0 === 'Made private: only you can see this thread now.' && a1 === a0 + ' One deleted file of this thread can no longer be restored.' && a3 === a0 + ' 3 deleted files of this thread can no longer be restored.', [a0, a1, a3].join(' | '));
    S.fail = function (q) { return q.action === 'set_private' ? { ok: { status: 'success', audience: [] } } : q.action === 'list' ? { net: true } : null; };
    $p().trigger('click'); await wait(100);
    ok('FS-private-list-unread', /^Made private: .* The list could not be read again/.test(line() || '') && $p().length === 1 && !$p().prop('disabled'), line() + ' / ' + $p().prop('disabled'));
    S.fail = function (q) { return q.action === 'set_private' ? { status: 404, json: { status: 'error', message: 'This note was deleted.' } } : null; };
    l = sent('list'); $p().trigger('click'); await wait(100);
    ok('FS-private-note-gone', sent('list') === l + 1, (sent('list') - l) + ' lists asked');
    S.fail = null;
}
async function runZip() {   // the panel closed while a zip is on its way
    user('editor');
    await fresh(3, 0, true);
    S.zipLat = 3000;
    $('#jfZipBtn').trigger('click'); await wait(100); await closePanel(); await openPanel(); await files();
    ok('FS-zip-still-shown', $('#jfZipLine .jf-zip-cancel').length === 1 && $('#jfZipBtn').prop('disabled') && $('#jfZipBtn').text() === 'Downloading\u2026' && $('#jfLiveList .jf-pick:enabled').length === 0, vis('#jfZipLine') + ' / ' + btn('#jfZipBtn'));
    $('#jfZipBtn').trigger('click'); await wait(20);
    ok('FS-zip-one-at-a-time', T.fetches.length === 1, T.fetches.length + ' fetched');
    await until(function () { return T.saves.length > 0; });
    ok('FS-zip-ends-in-the-open-panel', T.saves.length === 1 && /^Saved /.test(vis('#jfZipLine .jf-zip-text') || '') && !T.toasts.length && btn('#jfZipBtn') === 'Download all 3 (.zip)', vis('#jfZipLine') + ' / ' + T.toasts.join());
    // done, then failed, while the panel is shut
    S.zipLat = 900; T.saves = [];
    $('#jfZipBtn').trigger('click'); await wait(50); await closePanel(); await wait(600);
    ok('FS-zip-done-while-shut', T.saves.length === 1 && T.toasts.length === 1 && /^Journal files: Saved /.test(T.toasts[0]), T.toasts.join(' | '));
    await openPanel(); await files(); T.toasts = [];
    S.fetch = function (u, b) { return b.action === 'files_zip' ? wait(900).then(function () { throw new TypeError('Failed to fetch'); }) : null; };
    $('#jfZipBtn').trigger('click'); await wait(50); await closePanel(); await wait(600);
    ok('FS-zip-failed-while-shut', T.toasts.length === 1 && /^Journal files: .*connection failed/.test(T.toasts[0]), T.toasts.join(' | '));
    await openPanel();
    ok('FS-zip-failure-said-on-opening', /connection failed/.test(line() || ''), line());
    // the parts left of one whose part ended while the panel was shut
    await fresh(3, 0, true); S.zip = { max_files: 1, max_bytes: 1e8 }; window.PenumbraJournal.reload(); await wait(60);
    S.zipLat = 900; $('#jfZipBtn').trigger('click'); await wait(50); await closePanel(); await wait(600); S.zipLat = 0;
    await openPanel(); await files();
    ok('FS-zip-parts-left-after-opening', btn('#jfZipBtn') === 'Download part 2 of 3' && /Download part 2 of 3 next/.test(vis('#jfZipLine') || ''), btn('#jfZipBtn') + ' / ' + vis('#jfZipLine'));
    // the parts fetched stay known over closing and opening: after a part saved with the panel open, and after one that failed while it was shut
    var parts = async function (n) { await fresh(n, 0, true); S.zip = { max_files: 1, max_bytes: 1e8 }; window.PenumbraJournal.reload(); await wait(60); }, asked = function () { return T.fetches.map(function (f) { return f.part; }).join(); };
    var next = async function () { var k = T.saves.length; $('#jfZipBtn').trigger('click'); await until(function () { return T.saves.length > k; }); await wait(20); };
    await parts(3); await next(); await closePanel(); await openPanel(); await files();
    var was = btn('#jfZipBtn') + ' / ' + vis('#jfZipLine');
    S.fetch = function (u, b) { return b.action === 'files_zip' ? wait(900).then(function () { throw new TypeError('Failed to fetch'); }) : null; };
    $('#jfZipBtn').trigger('click'); await wait(50); await closePanel(); await wait(600); S.fetch = null;
    await openPanel(); await files();
    var failedShut = btn('#jfZipBtn') + ' / ' + vis('#jfZipLine') + ' / ' + line();
    await next(); await next();
    ok('FS-zip-parts-kept-over-closing', /^Download part 2 of 3 \/ Saved .*Download part 2 of 3 next\.\s*Start over$/.test(was) && asked() === '1/3,2/3,2/3,3/3' && T.saves.length === 3, was + ' ' + asked());
    ok('FS-zip-parts-kept-over-a-failure', /^Download part 2 of 3 \/ Saved .*Start over \/ Journal files: .*connection failed/.test(failedShut), failedShut);
    await closePanel(); await openPanel(); await files();
    ok('FS-zip-all-parts-saved-forgotten', btn('#jfZipBtn') === 'Download all 3 in 3 zips' && vis('#jfZipLine') === null, btn('#jfZipBtn') + ' / ' + vis('#jfZipLine'));
    // ...unless they were of every file and the list has another one by now; the parts of picked files do not care
    await parts(3); await next(); await closePanel();
    S.notes.push(await mkFile('Doc 4.pdf', 1000, { ID: 4, fid: 104 }, true)); await openPanel(); await files();
    ok('FS-zip-parts-of-another-list', btn('#jfZipBtn') === 'Download all 4 in 4 zips' && vis('#jfZipLine') === 'Part 1 of 3 was saved. The files to download have changed, so the parts start again.', btn('#jfZipBtn') + ' / ' + vis('#jfZipLine'));
    await parts(3); item(1).find('.jf-pick').prop('checked', true).trigger('change'); item(2).find('.jf-pick').prop('checked', true).trigger('change');
    await next(); await closePanel(); await openPanel(); await files();
    ok('FS-zip-parts-of-picked-files', btn('#jfZipBtn') === 'Download part 2 of 2', btn('#jfZipBtn') + ' / ' + vis('#jfZipLine'));
    // ...shown picked, and kept when the list is sorted; so are the parts of the files a filter showed
    var ticked = function () { return $('#jfLiveList .jf-pick:checked').length; }, sort = async function (v) { $('#jfSort').val(v).trigger('change'); await wait(20); }, t0 = ticked();
    await sort('name');
    ok('FS-zip-parts-picked-then-sorted', t0 === 2 && ticked() === 2 && btn('#jfZipBtn') === 'Download part 2 of 2' && !/start again/.test(vis('#jfZipLine') || ''), [t0, ticked(), btn('#jfZipBtn'), vis('#jfZipLine')]);
    await parts(2); S.notes.push(await mkFile('Plan a.pdf', 1000, { ID: 8, fid: 108 }, true), await mkFile('Plan b.pdf', 1000, { ID: 9, fid: 109 }, true)); window.PenumbraJournal.reload(); await wait(60);
    typeIn('#jfFilter', 'plan'); await wait(700); await next(); await closePanel(); await openPanel(); await files(); await sort('name'); T.fetches = []; var left = btn('#jfZipBtn'); await next();
    ok('FS-zip-parts-of-a-filter-sorted', left === 'Download part 2 of 2' && T.fetches.length === 1 && T.fetches[0].part === '2/2' && /^[89]$/.test(String(T.fetches[0].note_ids)), [left, T.fetches]);
    await sort('new');
    // its end, said also to a reader who is on the Notes tab by then; the words of one that failed go with the next
    await fresh(2, 0, true); S.zipLat = 900;
    var onNotes = async function () { await files(); $('#jfZipBtn').trigger('click'); await wait(50); $('#journalTabBtnNotes').trigger('click'); await wait(1200); return line(); }, z1 = await onNotes();
    S.fetch = function (u, b) { return b.action === 'files_zip' ? wait(900).then(function () { throw new TypeError('Failed to fetch'); }) : null; };
    var z2 = await onNotes(); S.fetch = null; S.zipLat = 0; T.saves = [];
    ok('FS-zip-ends-while-on-notes', /^Journal files: Saved /.test(z1 || '') && /^Journal files: .*connection failed/.test(z2 || '') && !T.toasts.length, [z1, z2, T.toasts]);
    await files(); $('#jfZipBtn').trigger('click'); await until(function () { return T.saves.length > 0; }); await wait(20);
    ok('FS-zip-words-of-before-gone', line() === null && /^Saved /.test(vis('#jfZipLine .jf-zip-text') || ''), [line(), vis('#jfZipLine')]);
    // opened again, but Files not clicked: there is no zip line yet, so the panel's own line says how it ended
    var ends = { saved: /^Journal files: Saved .*2 files/, failed: /^Journal files: The zip could not be downloaded: the connection failed/, changed: /^Journal files: \u201cA <i>b<\/i>\.pdf\u201d has a new version\.$/ };
    for (var how in ends) {
        await fresh(2, 0, true); S.zipLat = 3000;
        S.fetch = how === 'saved' ? null : (function (h) { return function (u, b) { return b.action !== 'files_zip' ? null : wait(3000).then(function () {
            if (h === 'failed') throw new TypeError('Failed to fetch');
            return new Response(JSON.stringify({ status: 'error', code: 'changed', message: '\u201cA <i>b</i>.pdf\u201d has a new version.' }), { status: 409, headers: { 'Content-Type': 'application/json' } });
        }); }; })(how);
        $('#jfZipBtn').trigger('click'); await wait(50); await closePanel(); await openPanel();
        var before = line() + ' ' + $('#jfZipLine').length + ' ' + $('#journalTabBtnNotes').hasClass('is-active');
        await wait(2500);
        ok('FS-zip-ends-on-the-notes-tab (' + how + ')', before === 'null 0 true' && ends[how].test(line() || '') && !T.toasts.length, before + ' then ' + line() + ' / ' + T.toasts.join());
    }
    S.fetch = null; S.zipLat = 0;
    // opened on another report meanwhile: nothing of it there
    await fresh(2, 0, true); S.zipLat = 1500;
    $('#jfZipBtn').trigger('click'); await wait(50); await closePanel();
    Penumbra.journalReportId = 'rpt2'; window.PenumbraJournal.reset(); await openPanel(); await files();
    ok('FS-zip-not-in-another-report', vis('#jfZipLine') === null && btn('#jfZipBtn') === 'Download all 2 (.zip)', vis('#jfZipLine') + ' / ' + btn('#jfZipBtn'));
    await wait(1500);
    ok('FS-zip-of-another-report-told', T.toasts.length === 1 && /^In the report you had open before: Journal files: Saved /.test(T.toasts[0]) && vis('#jfZipLine') === null, T.toasts.join(' | ') + ' / ' + vis('#jfZipLine'));
    Penumbra.journalReportId = 'rpt1'; window.PenumbraJournal.reset(); S.zipLat = 0;
}
function kindOf() { return $('#journalStatusLine').attr('data-kind'); }
async function runLate() {   // no answer to a hold or a restore; answers that come while the panel, opened again, still reads its list
    user('admin');
    await fresh(2, 2);
    var how = null, on = true, s, LOST = function (w) { return 'No answer came back, so the ' + w + ': the list is read again. Look at it before you try again.'; };
    S.fail = function (q) { if (!on || !how || (q.action !== 'file_hold' && q.action !== 'file_restore')) return null; if (how.done) { on = false; route(q); on = true; } return how.ans; };
    var hold = async function (id) { item(id).find('.jf-file-hold').trigger('click'); await wait(20); typeIn(item(id).find('.jf-file-reason'), 'audit'); item(id).find('.jf-file-hold-go').trigger('click'); await wait(60); return line() + ' / ' + kindOf(); };
    how = { done: true, ans: { net: true } }; s = await hold(1); await wait(2200);
    ok('FS-hold-noanswer', s === LOST('hold may have been changed') + ' / warn' && item(1).hasClass('is-held'), [s, item(1).hasClass('is-held')]);
    how = { done: false, ans: { status: 504, text: '<html>Gateway</html>' } }; s = await hold(2); await wait(2200);
    var f = item(2).find('.jf-file-reason').val() + ' ' + btn(item(2).find('.jf-file-hold-go'));
    ok('FS-hold-noanswer-not', s === LOST('hold may have been changed') + ' / warn' && !item(2).hasClass('is-held') && f === 'audit Hold', [s, item(2).hasClass('is-held'), f]);
    how = { done: false, ans: { status: 503, json: { status: 'error', message: 'The file store is busy.' } } }; item(2).find('.jf-file-hold-go').trigger('click'); await wait(60);
    ok('FS-hold-answer-in-words', line() === 'The file store is busy.' && kindOf() === 'error', line());
    how = { done: true, ans: { net: true } }; T.rowChanged = 0; $('#jfDelWrap .jf-restore').first().trigger('click'); await wait(60); s = line() + ' / ' + kindOf(); await wait(2200);
    ok('FS-restore-noanswer', s === LOST('file may have been restored') + ' / warn' && names().length === 3 && $('.jf-restore').length === 1 && T.rowChanged === 1, [s, names(), $('.jf-restore').length, T.rowChanged]);
    how = { done: false, ans: { net: true } }; $('#jfDelWrap .jf-restore').first().trigger('click'); await wait(2300);
    ok('FS-restore-noanswer-not', btn('.jf-restore') === 'Restore' && names().length === 3, [btn('.jf-restore'), names()]);
    // a new version, new details, a type renamed: done while the list the panel shows next was asked for before them
    user('editor');
    var SET = function () { return { ok: { status: 'success', ready: true, types: clone(S.types), notify: [], rev: 'r1', types_max: 100, notify_max: 50, warn_days: 30 } }; };
    var during = async function (act, fill, answer) {
        await fresh(1, 0); S.types = [{ name: 'Cert', group: '', months: 12 }]; S.meta = { 101: { t: 'Cert', g: '', up: 'me', at: '2026-12-11 10:00:00' } }; window.PenumbraJournal.reload(); await wait(60);
        var mine = function (q) { return q.action === act && (act !== 'files_settings' || !!q.types); };
        S.fail = function (q) { return mine(q) ? answer(q) : q.action === 'files_settings' ? SET() : null; };
        S.lat = function (q) { return mine(q) ? 1700 : 5; };
        await fill(); await closePanel();
        S.lat = function (q) { return q.action === 'list' ? 1500 : 5; };
        T.rowChanged = 0; window.PenumbraJournal.open(); await wait(3500); S.lat = 5; await files();
    };
    await during('file_version', async function () {
        item(1).find('.jf-nv-btn').trigger('click'); await wait(20);
        var dt = new DataTransfer(), el = item(1).find('.jf-nv-file')[0]; dt.items.add(new File(['%PDF-1.4 x'], 'Newer.pdf', { type: 'application/pdf' })); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); await wait(20);
        item(1).find('.jf-nv-go').trigger('click');
    }, function () { S.notes = [$.extend({}, S.notes[0], { ATTACH_NAME: 'Newer.pdf', ATTACH_FILE_ID: '901' })]; S.meta = { 901: { v: 2, up: 'me', at: '2026-12-23 09:00:00' } }; return { ok: { status: 'success', message: 'Version 2 saved.' } }; });
    ok('FS-version-while-listing', names().join() === 'Newer.pdf' && T.rowChanged > 0 && line() === '\u201cDoc 1.pdf\u201d: Version 2 saved.', [names(), T.rowChanged, line()]);
    await during('file_details', async function () { item(1).find('.jf-det-btn').trigger('click'); await wait(20); typeIn(item(1).find('.jf-docform .journal-doc-date'), '2026-02-02'); item(1).find('.jf-det-save').trigger('click'); },
        function () { S.meta[101].t = 'Theirs'; return { ok: { status: 'success', message: 'Saved.', file_id: 101 } }; });
    ok('FS-details-while-listing', item(1).find('.jf-type').text() === 'Theirs' && T.rowChanged > 0, [item(1).find('.jf-type').text(), T.rowChanged, line()]);
    await during('files_settings', async function () { $('.jf-set-open').trigger('click'); await wait(50); typeIn('#jfSetWrap .jf-t-name', 'Badge'); $('#jfSetWrap .jf-set-save').trigger('click'); },
        function (q) { S.types = [{ name: 'Badge', group: '', months: 12 }]; S.meta[101].t = 'Badge'; return { ok: $.extend(SET().ok, { rev: 'r2', renamed: 1, moved: 0, message: 'Saved. A file carries the new type name.' }) }; });
    ok('FS-settings-while-listing', item(1).find('.jf-type').text() === 'Badge' && T.rowChanged > 0, [item(1).find('.jf-type').text(), T.rowChanged, line()]);
    S.fail = null; S.types = []; S.meta = {};
}
async function runMany() {   // Deleted files past the newest 300
    user('admin'); await fresh(1, 0);
    for (var i = 0; i < 620; i++) S.deleted.push(del(mkNote({ ID: 5000 + i, ATTACH_NAME: 'Old ' + i + '.pdf', ATTACH_SIZE: '900', ATTACH_FILE_ID: String(90000 + i) })));
    await closePanel(); await openPanel(); await files(); await wait(100);
    var rows = function () { return $('#jfDelWrap .jf-item').length; }, said = function () { return $('#jfDelWrap .jf-intro').last().text(); }, $b = $('#jfDelWrap .jf-del-more'), t = [rows(), said()];
    S.lat = 100; $b[0].focus(); $b[0].click(); await wait(30); t.push(btn('#jfDelWrap .jf-del-more')); await wait(400); t.push(rows(), said(), $(document.activeElement).attr('data-file-id'));
    ok('FS-deleted-show-more', t.join() === '300,The newest 300 are listed; 320 more are kept. Show 300 more,Loading\u2026 (off),600,The newest 600 are listed; 20 more are kept. Show 20 more,90300', t);
    $('#jfDelWrap .jf-del-more').trigger('click'); await wait(400); t = [rows(), $('#jfDelWrap .jf-del-more').length, /are listed/.test($('#jfDelWrap').text())];
    $('#jfDelWrap .jf-item[data-file-id="90619"] .jf-restore').trigger('click'); await wait(700); t.push(rows(), names().join());
    ok('FS-deleted-oldest-restored', t.join() === '620,0,false,619,Old 619.pdf,Doc 1.pdf' || t.join() === '620,0,false,619,Doc 1.pdf,Old 619.pdf', t);
    await closePanel(); await openPanel(); await files(); await wait(400); ok('FS-deleted-300-again', rows() === 300, rows()); S.lat = 5; S.deleted = [];
}
async function runLocks() {   // a form on its way stays as it was sent, and is given back when it was refused
    user('editor');
    await fresh(1, 0);
    var had = window.Penumbra.journalDocOptionsHtml, REFUSED = { status: 500, json: { status: 'error', message: 'Refused.' } }, ans = REFUSED, off, t;
    window.Penumbra.journalDocOptionsHtml = function (ts, own) { return '<option value="">None</option>' + ts.map(function (x, i) { return '<option value="' + (i + 1) + '" data-name="' + x.name + '" data-group=""' + (own && own.name === x.name ? ' selected' : '') + '>' + x.name + '</option>'; }).join(''); };
    S.types = [{ name: 'Cert', group: '', months: 12, keep: 10, keep_from: 'added' }]; S.meta = { 101: { t: 'Cert', g: '', k: '2036-12-11', kr: 1, up: 'me', at: '2026-12-11 10:00:00' } }; window.PenumbraJournal.reload(); await wait(60);
    var SET = function () { return { ok: { status: 'success', ready: true, types: clone(S.types), notify: [], rev: 'r1', types_max: 100, notify_max: 50, warn_days: 30 } }; }, sentSet = function (q) { return q.action === 'files_settings' && !!q.types; };
    S.fail = function (q) { return q.action === 'file_details' || q.action === 'file_version' ? REFUSED : sentSet(q) ? (typeof ans === 'function' ? ans(q) : ans) : q.action === 'files_settings' ? SET() : null; };
    S.lat = function (q) { return q.action === 'file_details' || q.action === 'file_version' || sentSet(q) ? 900 : 5; };
    off = function (f) { return item(1).find(f).find('select, input[type="date"], input[type="checkbox"]').map(function () { return this.disabled ? 1 : 0; }).get().join(''); };
    item(1).find('.jf-det-btn').trigger('click'); await wait(20); typeIn(item(1).find('.jf-docform .journal-doc-date'), '2026-02-02'); t = [off('.jf-docform')];
    item(1).find('.jf-det-save').trigger('click'); await wait(50); t.push(off('.jf-docform')); await wait(1100); t.push(off('.jf-docform'), item(1).find('.jf-docform .journal-doc-date').val());
    ok('FS-det-locked', t.join() === '00000,11111,00000,2026-02-02', t);
    item(1).find('.jf-nv-btn').trigger('click'); await wait(20);
    var dt = new DataTransfer(), el = item(1).find('.jf-nv-file')[0]; dt.items.add(new File(['%PDF-1.4 x'], 'c.pdf', { type: 'application/pdf' })); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); await wait(20);
    typeIn(item(1).find('.jf-nvform .journal-doc-exp'), '2027-02-02'); t = [off('.jf-nvform')];
    item(1).find('.jf-nv-go').trigger('click'); await wait(50); t.push(off('.jf-nvform')); await wait(1100); t.push(off('.jf-nvform'), item(1).find('.jf-nvform .journal-doc-exp').val());
    ok('FS-nv-locked', t.join() === '00,11,00,2027-02-02', t);
    // the settings: nothing in the box can be reached; given back when refused, and when the server asks first
    var reach = function (sel) { var e = $(sel)[0]; if (!e) return 'none'; e.scrollIntoView({ block: 'center' }); var r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; };
    $('.jf-set-open').trigger('click'); await wait(50); t = [reach('#jfSetWrap .jf-t-keep'), reach('#jfSetWrap .jf-t-add')]; $('#jfSetWrap .jf-t-keep').val('5').trigger('change');
    $('#jfSetWrap .jf-set-save').trigger('click'); await wait(50); t.push(reach('#jfSetWrap .jf-t-keep'), reach('#jfSetWrap .jf-t-add')); await wait(1100); t.push(reach('#jfSetWrap .jf-t-keep'), $('#jfSetWrap .jf-t-keep').val());
    ok('FS-set-still', t.join() === 'true,true,false,false,true,5' && /Refused\./.test($('#jfSetWrap .jf-set-err').text()), t);
    var asked = []; ans = function (q) { asked.push((q.types[0].keep || 'none') + (q.keep_confirm ? ' anyway' : '')); return q.keep_confirm ? { ok: $.extend(SET().ok, { rev: 'r2', message: 'Saved.' }) } : { status: 409, json: { status: 'error', code: 'keep_earlier', earlier: 2, message: 'Two files would be kept for less time.' } }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); await wait(50); if (reach('#jfSetWrap .jf-t-keep') === true) $('#jfSetWrap .jf-t-keep').val('').trigger('change').trigger('input'); await wait(1100);
    t = [reach('#jfSetWrap .jf-set-anyway'), $(document.activeElement).hasClass('jf-set-anyway')]; $('#jfSetWrap .jf-set-anyway').trigger('click'); await wait(1100);
    ok('FS-set-anyway-as-asked', t.join() === 'true,true' && asked.join() === '5,5 anyway', [t, asked]);
    // "Checking..." is said in the form it is about, not in one opened anew
    ans = { net: true }; S.lat = function (q) { return sentSet(q) ? 1700 : 5; };
    await wait(20); $('.jf-set-open').trigger('click'); await wait(50); typeIn('#jfSetWrap .jf-t-name', 'Card'); $('#jfSetWrap .jf-set-save').trigger('click'); await wait(1750); t = [vis('#jfSetWrap .jf-set-save')]; await wait(2300);
    $('#jfSetWrap .jf-set-save').trigger('click'); await closePanel(); await openPanel(); await files(); $('.jf-set-open').trigger('click'); await wait(50); typeIn('#jfSetWrap .jf-t-name', 'Certificate'); await wait(500); t.push(vis('#jfSetWrap .jf-set-save'), vis('#jfSetWrap .jf-set-err'));
    ok('FS-set-checking-its-own', t[0] === 'Checking\u2026' && t[1] === 'Save' && !t[2] && $('#jfSetWrap .jf-t-name').val() === 'Certificate', t);
    await wait(2300); S.fail = null; S.lat = 5; S.types = []; S.meta = {}; window.Penumbra.journalDocOptionsHtml = had; $('#jfSetWrap .jf-set-cancel').trigger('click');
}
async function runFocus() {   // where the keyboard is after a list was drawn again
    user('admin');
    await fresh(104, 3);
    var ids = names();
    press($('.jf-show-more')[0]); await wait(20);
    ok('FS-focus-show-more', /^jf-pick of /.test(at()) && $(document.activeElement).closest('.jf-file').index() === 100 && $('#jfAnnounce').text() === '104 of 104 files shown.', at() + ' / ' + $('#jfAnnounce').text());
    press(item(4).find('.jf-file-hold')[0]); await wait(20);
    press(item(4).find('.jf-file-hold-cancel')[0]); await wait(20);
    ok('FS-focus-hold-cancelled', at() === 'jf-btn jf-btn-quiet jf-file-hold of 4', at());
    press(item(4).find('.jf-file-hold')[0]); typeIn('.jf-file-reason', 'audit'); press(item(4).find('.jf-file-hold-go')[0]); await wait(150);
    ok('FS-focus-held', at() === 'jf-btn jf-btn-quiet jf-file-release of 4', at());
    press(item(4).find('.jf-file-release')[0]); await wait(150);
    ok('FS-focus-released', at() === 'jf-btn jf-btn-quiet jf-file-hold of 4', at());
    press($('.jf-restore')[1]); await wait(150);
    ok('FS-focus-restored', at() === 'jf-btn jf-restore of f' + $('#jfDelWrap .jf-item').eq(1).attr('data-file-id'), at());
    press($('.jf-restore')[0]); await wait(150); press($('.jf-restore')[0]); await wait(150);
    ok('FS-focus-last-restored', at() === 'jfDelHead', at());
    item(6).find('.jf-pick')[0].focus(); window.PenumbraJournal.reload(); await wait(100);
    ok('FS-focus-over-a-reload', /^jf-pick\S* of 6$/.test(at()), at());
    press($('#jfHoldReason')[0]); typeIn('#jfHoldReason', 'records'); window.PenumbraJournal.reload(); await wait(100);
    ok('FS-report-reason-kept', $('#jfHoldReason').val() === 'records' && document.activeElement === $('#jfHoldReason')[0], $('#jfHoldReason').val() + ' / ' + at());
    press($('.jf-report-hold')[0]); await wait(150);
    ok('FS-focus-report-held', /jf-report-release/.test(at()), at());
    press($('.jf-report-release')[0]); await wait(150);
    ok('FS-focus-report-released', /jf-report-hold|jfHoldReason/.test(at()), at());
    // Deleted files could not be read again after a restore, or a second time: the button that asks again
    await fresh(4, 2); S.fail = function (q) { return q.action === 'files_deleted' ? { status: 500, text: 'x' } : null; };
    press($('.jf-restore')[0]); await wait(150); var first = at();
    press($('#jfDelWrap .jf-again')[0]); await wait(150);
    ok('FS-focus-deleted-unread', first === 'jf-linkbtn jf-again' && at() === first, first + ' then ' + at());
    S.fail = null; press($('#jfDelWrap .jf-again')[0]); await wait(150);
    ok('FS-focus-deleted-read-again', at() === 'jfDelHead', at());
    // a reader who has gone on is left alone
    S.lat = 200; press(item(4).find('.jf-file-hold')[0]); typeIn('.jf-file-reason', 'audit'); press(item(4).find('.jf-file-hold-go')[0]); await wait(20);
    $('#jfFilter')[0].focus(); await wait(700);
    ok('FS-focus-gone-on-left-alone', at() === 'jfFilter' && item(4).find('.jf-file-release').length === 1, at());
    S.lat = 5;
}
async function runUsers() {   // no file store, a reader, an editor, an administrator
    user('reader');
    await fresh(2, 1);
    ok('FS-user-reader', names().length === 2 && !$('#jfLiveList .jf-file-hold, #jfLiveList .jf-hist-btn').length && !$('#jfHoldWrap').children().length && btn('#jfZipBtn') === 'Download all 2 (.zip)' && $('.jf-restore').length === 1, names().length + ' ' + btn('#jfZipBtn'));
    user('admin'); await fresh(2, 1);
    ok('FS-user-admin', $('#jfLiveList .jf-file-hold').length === 2 && $('#jfLiveList .jf-hist-btn').length === 2 && $('.jf-report-hold').length === 1 && $('#jfDelWrap .jf-file-hold').length === 1, $('#jfLiveList .jf-file-hold').length);
    // a site without the file store: the list's answer has no files; the tab stands for the files on the notes
    user('editor'); await fresh(2, 0);
    S.fail = function (q) { return q.action === 'list' ? { ok: { status: 'success', installed: true, private_ready: true, data: clone(S.notes.map(function (n) { return $.extend({}, n, { ATTACH_FILE_ID: null }); })), report: { id: 1, short_id: 'rpt1', title: 'R' } } } : null; };
    await closePanel(); await openPanel(); await files();
    ok('FS-user-no-store', names().length === 2 && $('#jfDelWrap').html() === '' && $('#jfHoldWrap').html() === '', [names().length, $('#jfDelWrap').html(), $('#jfHoldWrap').html(), $('#jfLiveList .jf-hist-btn').length]);
    var fs0 = sent('files_search'); typeIn('#jfFilter', 'doc 1'); await wait(700);
    ok('FS-user-no-store-filter', names().join() === 'Doc 1.pdf' && sent('files_search') === fs0 && vis('#jfTextLine') === null, names().join());
    S.fail = null;
}
async function runLook() {   // sizes and frames, by measuring
    user('admin');
    await fresh(1, 1);
    var long = JSON.stringify({ Investigator: 'Firstname Lastname-Hyphenated', Sponsor: 'National Institute of Food and Agriculture', Project: '123456' });
    S.types = [{ name: 'Agreement', group: '' }];
    S.notes.push(await mkFile('Short.pdf', 10, { ID: 2, fid: 102, SCOPE: 'row', ROW_KEY: 'k', ROW_SNAPSHOT: long }, false), await mkFile('Filed.pdf', 10, { ID: 3, fid: 103, SCOPE: 'row', ROW_KEY: 'k', ROW_SNAPSHOT: long, FILED_UNDER: ['OLD KEY COLUMN'] }, false));
    window.PenumbraJournal.reload(); await wait(100);
    var R = function (e) { return e.getBoundingClientRect(); }, inside = function (a, b) { return R(a).left >= R(b).left - 1 && R(a).right <= R(b).right + 1; };
    var chip = function (id, end) {
        var $i = item(id), c = $i.find('.journal-note-rowref')[0], t = c && $(c).find('.journal-note-rowref-t')[0], g = c && $(c).find(end)[0], m = $i.find('.jf-main')[0];
        if (!t || !g) return 'its parts are missing';
        return !inside(c, m) ? 'wider than its column' : !inside(g, c) || !R(g).width ? 'the end is out of sight' : t.scrollWidth > t.clientWidth && getComputedStyle(t).textOverflow !== 'ellipsis' ? 'no dots' : 'ok';
    };
    $('#jfLiveList').css('width', '460px');
    ok('FS-chip-in-its-column', chip(2, '.journal-note-rowref-go') === 'ok', chip(2, '.journal-note-rowref-go'));
    ok('FS-chip-filed-in-sight', chip(3, '.journal-note-filed-tag') === 'ok' && R(item(3).find('.journal-note-rowref-t')[0]).width > 0, chip(3, '.journal-note-filed-tag'));
    ok('FS-chip-words', item(2).find('.journal-note-rowref').text() === '\u2637 Investigator: Firstname Lastname-Hyphenated \u00b7 Sponsor: National Institute of Food and Agriculture \u00b7 Project: 123456 \u2197', item(2).find('.journal-note-rowref').text());
    $('#jfLiveList').css('width', '');
    // the text for screen readers belongs to the tab's own box: the dialog has one scroll bar
    for (var i = 10; i < 40; i++) S.notes.push(await mkFile('More ' + i + '.pdf', 10, { ID: i, fid: 200 + i }, false));
    var tail = 'Subaward agreement amendment 3 - fully executed 2026-11-30 and a long tail', vs = [{ id: 7, v: 1, name: tail + ', ' + tail + '.pdf', size: 10240, by: 'me', at: '2026-12-01 10:00:00' }];
    S.meta = { 102: { v: 2, vs: vs, at: '2026-12-10 10:00:00', up: 'me' } }; $.extend(S.deleted[0].row, { version_no: 2, vs: vs });
    window.PenumbraJournal.reload(); await wait(100);
    item(2).find('.jf-vers-btn').trigger('click'); $('#jfDelWrap .jf-kvers-btn').trigger('click');
    var vc = $('#journalFilesBody .jf-vchip').get();
    ok('FS-long-version-name', vc.length === 2 && vc.every(function (c) { var t = $(c).find('.journal-attach-name')[0], z = $(c).find('.journal-attach-size')[0]; return inside(c, $(c).closest('.jf-main')[0]) && inside(z, c) && t.scrollWidth > t.clientWidth; }),
        vc.map(function (c) { return Math.round(R(c).right) + ' in ' + Math.round(R($(c).closest('.jf-main')[0]).right); }).join());
    $('#jfSetWrap .jf-set-open').trigger('click'); await wait(50);   // the settings form far down has some
    var d = $('#journalLightbox .lightbox-content')[0], b = $('#journalFilesBody')[0];
    ok('FS-one-scroll-bar', b.scrollHeight > b.clientHeight && d.scrollHeight <= d.clientHeight + 1, 'dialog ' + d.scrollHeight + ' in ' + d.clientHeight + ', list ' + b.scrollHeight + ' in ' + b.clientHeight);
    ok('FS-one-scroll-bar-tried', $('#jfSetWrap').find('*').filter(function () { return getComputedStyle(this).position === 'absolute'; }).length > 0);
    // the boxes and tabs in some themes
    var themes = ['', 'theme-light-sepia', 'theme-wolfpack', 'theme-dark-blue'], was = document.body.className, bad = [];
    $('#journalFilesBody').append('<div class="fs-try"><input type="text" class="jf-n-input" placeholder="p"><input type="text" class="jf-in" placeholder="p"><button type="button" class="jf-linkbtn">Load again</button><div class="jf-docform"><span class="journal-doc-f"><select class="journal-doc-type"><option>' + new Array(20).join('A long type ') + '</option></select></span></div></div>');
    $('#journalStatusLine').html('<button type="button" class="jf-linkbtn">Load again</button>').show();
    themes.forEach(function (th) {
        document.body.className = was + ' ' + th;
        var root = getComputedStyle($('#journalLightbox')[0]).getPropertyValue('--text-muted').trim(), probe = $('<i>').css('color', root || '#666').appendTo('#journalFilesBody')[0], muted = getComputedStyle(probe).color;
        ['#jfFilter', '.jf-n-input', '.fs-try .jf-in', '#jfHoldReason'].forEach(function (s) { var p = getComputedStyle($(s)[0], '::placeholder'); if (p.color !== muted || p.opacity !== '1') bad.push(th + ' placeholder ' + s + ' ' + p.color + ' ' + p.opacity + ' not ' + muted); });
        ['#jfFilter', '#journalSearch', '.jf-n-input'].forEach(function (s) { var c = getComputedStyle($(s)[0]); if (parseFloat(c.borderTopWidth) || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor) || c.boxShadow !== 'none') bad.push(th + ' box ' + s + ' ' + c.borderTopWidth + ' ' + c.backgroundColor + ' ' + c.boxShadow); });
        ['#journalTabBtnNotes', '#journalTabBtnFiles'].forEach(function (s) { var c = getComputedStyle($(s)[0]); if (parseFloat(c.borderTopWidth) || parseFloat(c.borderLeftWidth) || (s === '#journalTabBtnNotes' && !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor))) bad.push(th + ' tab ' + s + ' ' + c.borderTopWidth + ' ' + c.borderLeftWidth + ' ' + c.backgroundColor); });
        ['.fs-try .jf-linkbtn', '#journalStatusLine .jf-linkbtn'].forEach(function (s) { var c = getComputedStyle($(s)[0]); if (parseFloat(c.borderTopWidth) || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor)) bad.push(th + ' link ' + s + ' ' + c.borderTopWidth + ' ' + c.backgroundColor); });
        $('.jf-n-input')[0].focus(); if (getComputedStyle($('.jf-n-input')[0]).outlineStyle !== 'none') bad.push(th + ' ring in the pill');
        $(probe).remove();
    });
    document.body.className = was;
    var kinds = function (w) { return bad.filter(function (x) { return x.indexOf(w) >= 0; }); };
    ok('FS-placeholder-ink', !kinds(' placeholder ').length, kinds(' placeholder ').join(' | '));
    ok('FS-no-box-in-the-pill', !kinds(' box ').length, kinds(' box ').join(' | '));
    ok('FS-tabs-without-a-frame', !kinds(' tab ').length, kinds(' tab ').join(' | '));
    ok('FS-links-are-words', !kinds(' link ').length, kinds(' link ').join(' | '));
    ok('FS-one-focus-ring', !kinds(' ring ').length, kinds(' ring ').join(' | '));
    $('.fs-try').css('width', '200px'); var ty = $('.fs-try .journal-doc-type')[0];
    ok('FS-long-type-in-its-form', R(ty).right <= R($('.fs-try')[0]).right + 1, R(ty).width);
    $('.fs-try').remove(); $('#journalStatusLine').empty().hide();
    // on a phone: the same markup in a frame that narrow
    item(1).find('.journal-attach-name').add($('#jfDelWrap .journal-attach-name').first()).text('Subaward agreement amendment 3 - fully executed 2026-11-30 and a long tail.pdf');
    var f = $('<iframe style="width:375px;height:700px;border:0">').appendTo('body')[0], doc = f.contentDocument;
    doc.open(); doc.write('<!DOCTYPE html><html><head>' + $('head style').map(function () { return this.outerHTML; }).get().join('') + '</head><body>' + $('#journalLightbox')[0].outerHTML + '</body></html>'); doc.close();
    await wait(100);
    var fb = doc.getElementById('journalFilesBody');
    doc.getElementById('jfSetWrap').innerHTML = '';   // the settings table has its own say about narrow windows
    ok('FS-phone-no-sideways-scroll', fb.clientWidth > 200 && $(fb).find('.jf-vchip').length === 2 && fb.scrollWidth <= fb.clientWidth + 1, fb.scrollWidth + ' in ' + fb.clientWidth + ' ' + $(fb).find('*').filter(function () { return this.getBoundingClientRect().right > fb.getBoundingClientRect().right + 1; }).map(function () { return this.tagName + '.' + this.className + (this.id ? '#' + this.id : '') + ' ' + Math.round(this.getBoundingClientRect().width); }).get().slice(0, 12).join(' > '));
    $(doc.getElementById('journalTabFiles')).hide(); $(doc.getElementById('journalTabNotes')).show();
    var nh = $(doc).find('.journal-note[data-note-id="2"] .journal-note-head')[0], nc = nh && $(nh).find('.journal-note-rowref')[0];
    ok('FS-phone-chip-in-a-note', !!nc && R(nc).width > 120 && R(nc).right <= R(nh).right + 1 && nh.scrollWidth <= nh.clientWidth + 1, nc ? Math.round(R(nc).width) + ' in ' + Math.round(R(nh).width) + ' needs ' + nh.scrollWidth : 'no chip');
    $(f).remove(); S.meta = {};
}
(async function () {
    var parts = { runList: runList, runUnread: runUnread, runZip: runZip, runLate: runLate, runMany: runMany, runLocks: runLocks, runFocus: runFocus, runUsers: runUsers, runLook: runLook };
    for (var k in parts) { try { await parts[k](); } catch (e) { ok('FS-panel-run', false, k + ': ' + (e && (e.stack || e.message))); } }
    ok('FS-panel-no-errors', !OUT.length, OUT.join(' | '));
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
