// (2026-12-30, nofiles) The journal panel on a report that takes no files (window._penumbraJournalNoFiles, body.pnb-no-files: main.js sets both).
//   py -3 client_panel.py --tests client_nofiles_tests.js [--app <app dir>]
function off(x) { window._penumbraJournalNoFiles = x; document.body.classList.toggle('pnb-no-files', x); }
function tab() { return $('#journalTabBtnFiles').is(':visible'); }
function cur() { return $('.journal-tab.is-active').attr('data-jtab'); }
function fl(n) { return new File(['abc'], n, { type: 'text/plain' }); }
async function reopen() { await closePanel(); await openPanel(); await idle(); }
(async function () {
    try {
        user('admin'); await fresh(0, 0);
        ok('NF-none-on', tab() && $('#jfAddBtn').is(':visible') && $('#journalComposer .journal-attach-btn').css('display') !== 'none', [tab()]);
        off(true); await reopen();
        ok('NF-none', !tab() && cur() === 'notes' && !$('#journalComposer .journal-attach-btn').is(':visible') && $('#journalNoteText').is(':visible'), [tab(), cur()]);
        // an edit's end shows Attach inline: it stays away
        $('#journalComposer .journal-attach-btn').hide().show(); ok('NF-after-edit', !$('#journalComposer .journal-attach-btn').is(':visible'));
        // files on notes: listed, opened, details; no way to add
        await fresh(2, 0);
        ok('NF-files', tab() && names().length === 2 && !$('#jfAddBtn').is(':visible') && $('#jfZipBtn').is(':visible'), names());
        press(row(1).find('.jf-more-btn')[0]);
        var m = row(1).find('.jf-menu .jf-mi').map(function () { return $(this).text(); }).get().join('|');
        ok('NF-menu', m.indexOf('Edit details') >= 0 && m.indexOf('New version') < 0, m);
        Penumbra.journalFilesAdd([fl('a.txt')]); await idle();
        ok('NF-add-refused', !$('.jf-add').length && /does not take files/.test(line() || ''), line());
        var inp = Penumbra.journalPanelDropInput(true, { n: 1, x: 5, y: 5 }); ok('NF-drop-is-the-journals', !!inp, inp && inp.id);
        // a file picked in the note box all the same: not sent
        await closePanel(); await openPanel(); var dt = new DataTransfer(); dt.items.add(fl('b.txt')); $('#journalComposer .journal-attach-input')[0].files = dt.files; $('#journalNoteText').text('words');
        var n0 = sent('add'); press($('#journalPostBtn')[0]); await idle(); ok('NF-post-refused', sent('add') === n0 && /does not take files/.test(line() || ''), line());
        // only deleted ones; then only a hold; then nothing
        await fresh(0, 1); ok('NF-deleted', tab() && !/Use Add files/.test($('#jfLiveList').text()) && /does not take new ones/.test($('#jfLiveList').text()), $('#jfLiveList').text());
        await fresh(0, 0); S.hold = { at: '2026-12-23 09:00:00', by: 'me', reason: 'case' }; await reopen(); ok('NF-hold', tab());
        S.hold = null; await reopen(); ok('NF-gone', !tab());
        off(false); await reopen(); ok('NF-back', tab() && $('#journalComposer .journal-attach-btn').css('display') !== 'none');
        await files(); ok('NF-back-add', $('#jfAddBtn').is(':visible'));
    } catch (e) { ok('NF-run', false, e && (e.stack || e.message)); }
    ok('NF-no-errors', !OUT.length, OUT.join(' | '));
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
