// (2026-12-30, nofiles) A report that takes no files ("Allow file attachments" off), or that stopped taking them while the page was open: every way to put
// one in, and what is left behind. main.js's own journal code beside the panel.   client_nofiles_tests.js: the tab and its buttons.
//   py -3 client_add.py --tests client_addoff_tests.js [--app <app dir>]
function off(x) { window._penumbraJournalNoFiles = x; document.body.classList.toggle('pnb-no-files', x); }
var NOF = { status: 400, json: { status: 'error', code: 'nofiles', message: 'This report does not take files, so the note was not saved. Its owner or an editor can allow them.' } };
function tab() { return $('#journalTabBtnFiles').is(':visible'); }
function cur() { return $('.journal-tab.is-active').attr('data-jtab'); }
function edit(id) { click('#journalNotesList .journal-note[data-note-id="' + id + '"] .journal-note-edit-btn'); return wait(30); }
function drop(fs, el) { el.scrollIntoView({ block: 'nearest' }); var r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + 10, clientY: r.top + Math.min(10, r.height / 2), dataTransfer: dt(fs) }; el.dispatchEvent(new DragEvent('drop', o)); return wait(60); }
function sel() { return say('#journalComposer .journal-attach-selected'); }
function toast() { return T.toasts.map(function (t) { return $('<i>').html(typeof t === 'string' ? t : JSON.stringify(t)).text(); }).join(' | '); }
var PLAIN = function (q) { return q.action === 'add' && !q.attachment ? { ok: { status: 'success', message: 'Note saved.', mention_results: [], reply_results: [] } } : null; };   // a note of words goes as JSON
async function runOff() {
        // the page was open when the switch was saved off: the first file is refused, and the others are not sent only to hear the same
        await start('editor', 1, 0); S.fail = function (q) { return q.action === 'add' ? NOF : null; };
        await pick([F('A.pdf'), F('B.pdf'), F('C.pdf'), F('D.pdf')]); await add();
        ok('NO-one-is-enough', adds().length === 1 && form() === 'A.pdf,B.pdf,C.pdf,D.pdf' && /does not take files/.test(err(0) + say('.jf-a-no')), adds().length + ' ' + form() + ' ' + errs() + ' / ' + say('.jf-a-no'));
        // over 25 MB: refused at its first step, and the ones after it are not begun
        await start('editor', 1, 0); S.fail = function (q) { return q.action === 'upload_start' ? NOF : null; }; await pick([big('A.pdf', 30000000), big('B.pdf', 30000000)]); await add();
        ok('NO-large', acts('upload_start').length === 1 && adds().length === 0 && /does not take files/.test(err(0) + say('.jf-a-no')), acts('upload_start').length + ' ' + errs());
        // ...with its code, for whoever sends several (a Shared note's Save)
        var fd = new FormData(), code = ''; fd.append('action', 'add'); fd.append('report_id', 'rpt1'); await new Promise(function (go) { Penumbra.journalSend({ url: 'manage_journal.php', method: 'POST', data: fd, processData: false, contentType: false, dataType: 'json' }, big('C.pdf', 30000000)).fail(function (x) { code = ((x && x.responseJSON) || {}).code; }).always(go); });
        ok('NO-large-code', code === 'nofiles', String(code));
        // ...a note with a file: refused with its words, and what was written stays
        await start('editor', 1, 0); await closePanel(); await openPanel(); S.fail = function (q) { return q.action === 'add' ? NOF : null; };
        await drop([F('A.pdf')], $('#journalComposer')[0]); var had = sel(); $('#journalNoteText').text('my words').trigger('input'); click('#journalPostBtn'); await idle();
        ok('NO-note-kept', /A\.pdf/.test(had) && /does not take files/.test(line() || '') && $('#journalNoteText').text() === 'my words', had + ' / ' + line() + ' / ' + $('#journalNoteText').text());
        ok('NO-file-comes-out', $('#journalComposer .journal-attach-clear:visible').length === 1, sel()); click('#journalComposer .journal-attach-clear'); S.fail = PLAIN; click('#journalPostBtn'); await idle();
        ok('NO-then-it-posts', adds().length === 2 && !adds()[1].attachment && $('#journalNoteText').text() === '', adds().length + ' ' + line());
        // an editor turns it off with a file picked: the file can be taken out, the words go
        await start('editor', 1, 0); await closePanel(); await openPanel(); await drop([F('A.pdf')], $('#journalComposer')[0]); off(true); S.fail = PLAIN;
        $('#journalNoteText').text('w').trigger('input'); click('#journalPostBtn'); await idle(); var l = line(), n = adds().length; click('#journalComposer .journal-attach-clear'); await wait(20); var l2 = line(); click('#journalPostBtn'); await idle();
        ok('NO-picked-before', n === 0 && /does not take files/.test(l || '') && !/does not take files/.test(l2 || '') && adds().length === 1, [n, l, l2, adds().length].join(' / '));
        // dropped and pasted: on the box, on the panel, while a note is edited, on the Files tab, on Toggle History
        await start('editor', 1, 0); off(true); await closePanel(); await openPanel(); await drop([F('A.pdf')], $('#journalComposer')[0]); ok('NO-drop-box', /A\.pdf.*does not take files/.test(sel()), sel());
        await edit(1); T.toasts = []; await drop([F('B.pdf')], $('#journalComposer')[0]); var s1 = sel(); T.toasts = []; await drop([F('B.pdf')], $('#journalNotesList')[0]); var s2 = toast() + sel();
        ok('NO-drop-edit', /B\.pdf.*does not take files/.test(s1) && !/new note/.test(s1) && /does not take files/.test(s2) && !/goes on a note/.test(s2), s1 + ' / ' + s2);
        await files(); T.toasts = []; await drop([F('C.pdf')], $('#jfLiveList')[0]); var said = (line() || '') + ' ' + toast();
        ok('NO-drop-files-while-editing', /does not take files/.test(said) && !/goes on a note/.test(said) && form() === 'none', said);
        // Toggle History with the edit still open: no input takes it, and the words are the report's, not "a file goes on a note"
        Penumbra.journalPanelDropInput(true) !== null || 1; $('.journal-tab[data-jtab="history"]').show().trigger('click'); await wait(30); T.toasts = [];
        var lit = function (el) { var r = el.getBoundingClientRect(); el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20, dataTransfer: dt([F('x.pdf')]) })); var on = $('.journal-drop-target').length + '/' + document.body.classList.contains('journal-drop-armed'); window.dispatchEvent(new Event('dragend')); return on; };
        await drop([F('D.pdf')], $('#journalTabHistory')[0]); said = toast(); ok('NO-drop-history', cur() === 'history' && /D\.pdf.*does not take files/.test(said) && !/goes on a note/.test(said), cur() + ' ' + said);
        click('#journalTabBtnNotes'); await wait(20); var l0 = lit($('#journalComposer')[0]); off(false); var l1 = lit($('#journalComposer')[0]); off(true); ok('NO-drag-not-lit', l0 === '0/true' && l1 === '1/true', l0 + ' ' + l1);
        // the last file deleted: the reader stays on the tab while Deleted files has it, and lands on the notes when nothing is left
        await start('admin', 1, 0); off(true); await closePanel(); await openPanel(); await files(); S.notes = []; S.deleted.push(del(await mkFile('Gone.pdf', 900, { ID: 77, fid: 78, NOTE_TEXT: 'x' }, false)));
        loadNotesNow(); await idle(); ok('NO-last-deleted', tab() && cur() === 'files', [tab(), cur()].join());
        S.deleted = []; loadNotesNow(); await idle(); ok('NO-nothing-left', !tab() && cur() === 'notes' && $('#journalTabNotes').is(':visible'), [tab(), cur()].join());
        // the list cannot be read for once: nobody is sent away from the files they look at
        await start('admin', 2, 0); off(true); await closePanel(); await openPanel(); await files(); S.fail = function (q) { return q.action === 'list' ? { status: 500, json: { status: 'error', message: 'x' } } : null; };
        loadNotesNow(); await idle(); ok('NO-list-fails', tab() && cur() === 'files' && names().length === 2, [tab(), cur(), names().length].join()); S.fail = null;
        // the form open when it goes off, cancelled, undone
        off(false); await start('admin', 0, 0); await pick([F('A.pdf')]); off(true); await add(); var e = err(0), c0 = adds().length; click('.jf-a-cancel'); await wait(30); var c1 = cur(); click('.jf-a-undo'); await wait(30);
        ok('NO-form', c0 === 0 && /does not take files/.test(e) && (cur() !== 'files' || tab()), [c0, e, c1, cur(), tab()].join(' / '));
        off(false);
}
function loadNotesNow() { window.PenumbraJournal.reload(); }
runAll([runOff]);
