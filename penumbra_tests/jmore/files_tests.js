// "Add files" on the Files tab (addfiles) in a journal of more notes than are drawn: the two came on the same day, in the same file. The page is
// the jfiles suite's (client_add.py: the whole module with main.js's own journal code and row finder); start, pick, add, lose ... are its helpers.
var _r1 = route;
route = function (q) {   // the list as the server gives it: newest first; UNSEEN: what is new to the reader
    var r = _r1(q);
    if (q.action === 'list' && r.ok) { r.ok.data.sort(function (a, b) { return a.CREATED_AT < b.CREATED_AT ? 1 : a.CREATED_AT > b.CREATED_AT ? -1 : b.ID - a.ID; }); r.ok.unseen_ids = UNSEEN.slice(); }
    return r;
};
var UNSEEN = [];
function stamp(i) { var d = new Date(Date.UTC(2026, 9, 1) + i * 600000); return d.toISOString().slice(0, 19).replace('T', ' '); }
async function many(n, who) {   // n notes; the oldest has a file, and so does the one in the middle
    await start(who || 'reader', 0, 0); UNSEEN = []; S.notes = [];
    for (var i = 1; i <= n; i++) S.notes.push(mkNote($.extend({ ID: i, CREATED_BY: i % 2 ? 'alee' : 'bkim', AUTHOR_NAME: i % 2 ? 'Ann Lee' : 'Bo Kim', NOTE_TEXT: 'words ' + i + (i === 2 || i === n - 3 || i === n - 90 ? ' zebra' : ''), CREATED_AT: stamp(i) },
        i === 1 || i === Math.floor(n / 2) ? { ATTACH_NAME: i === 1 ? 'Old contract.pdf' : 'Middle.pdf', ATTACH_SIZE: '1000', ATTACH_MIME: 'application/pdf', ATTACH_FILE_ID: String(50000 + i), ATTACH_SHA256: 'ab'.repeat(32) } : {})));
    S.seq = 9000;
    await closePanel(); await openPanel(); await files(); T.ajax = [];
}
function cards() { return $('#journalNotesList .journal-note').map(function () { return +$(this).attr('data-note-id'); }).get(); }
function more() { var $m = $('#journalNotesList .journal-more .jf-more-of'); return $m.length ? $m.text() : 'none'; }
function newOnes() { return $('#journalNotesList .journal-note-new').map(function () { return +$(this).closest('.journal-note').attr('data-note-id'); }).get().join(); }
function notesTab() { $('#journalTabBtnNotes').trigger('click'); return wait(30); }
function ids(name) { return S.notes.filter(function (n) { return n.ATTACH_NAME === name; }).map(function (n) { return +n.ID; }); }
async function runBehind() {   // the files of notes that are not drawn; three files more
    var c, top;
    await many(450);
    ok('J-files-behind', names().join() === 'Middle.pdf,Old contract.pdf' && cards().length === 200 && cards().indexOf(1) < 0 && more() === '200 of 450 shown', [names().join(), cards().length, more()].join(' / '));
    await pick([F('Old contract.pdf'), F('B.pdf'), F('C.pdf')]);
    ok('J-twin-behind', /^A file with this name is here already\./.test(say(A(0).find('.jf-a-twin'))) && say(A(1).find('.jf-a-twin')) === '', say(A(0).find('.jf-a-twin')));
    await note(1, 'about B'); await takeRow(2, 'irb-7'); await add();
    top = ids('C.pdf').concat(ids('B.pdf'), ids('Old contract.pdf').filter(function (i) { return i !== 1; })).sort(function (a, b) { return b - a; });
    ok('J-added', line() === '3 files were added.' && form() === 'none' && names().slice(0, 3).sort().join() === 'B.pdf,C.pdf,Old contract.pdf' && names().length === 5, [line(), form(), names().join()].join(' / '));
    await notesTab(); c = cards();
    ok('J-on-top', c.length === 203 && c.slice(0, 3).join() === top.join() && c[3] === 450 && more() === '203 of 453 shown' && newOnes() === '', [c.length, c.slice(0, 4).join(), top.join(), more(), newOnes()].join(' / '));
    ok('J-row-said', /IRB-7/.test($('#journalNotesList .journal-note[data-note-id="' + ids('C.pdf')[0] + '"]').text()), '');
    await files(); press(item(1).find('.jf-show')[0] || item(1).find('[data-act="show"]')[0] || item(1).find('button:contains("Show note")')[0]); await wait(60);
    c = cards();
    ok('J-show-behind', c[0] === 1 && c.length > 200 && $(document.activeElement).closest('.journal-note').attr('data-note-id') === '1' && !$('#journalTabNotes').prop('hidden'), [c.slice(0, 3).join(), c.length, focusOn()].join(' / '));
}
async function runLostMany() {   // a file whose answer was lost, in a long list: found, not sent twice
    await many(450); await pick([F('Late.pdf', 1111)]); lose(/Late/, 3000); await add();
    ok('J-lost', /No answer came back/.test(line()) && form() === 'Late.pdf' && !ids('Late.pdf').length, [line(), form()].join(' / '));
    await wait(3000); T.ajax = []; await add();
    ok('J-lost-found', !adds().length && ids('Late.pdf').length === 1 && form() === 'none' && names()[0] === 'Late.pdf', [adds().length, ids('Late.pdf').length, form(), names()[0]].join(' / '));
    await notesTab(); ok('J-lost-one-more', cards().length === 201 && cards()[0] === ids('Late.pdf')[0] && more() === '201 of 451 shown', [cards().length, more()].join(' / '));
}
async function runFilter() {   // the notes are filtered as a file is added whose words fit
    await many(450); await notesTab(); typeIn('#journalSearch', 'zebra'); await wait(400);
    ok('J-filter', cards().join() === '447,360,2' && more() === 'none', cards().join());
    await files(); await pick([F('Z.pdf'), F('Y.pdf')]); await note(0, 'a zebra crossing'); await add(); await notesTab();
    ok('J-filter-stays', cards().join() === ids('Z.pdf').concat(447, 360, 2).join() && $('#journalSearch').val() === 'zebra', cards().join() + ' ' + $('#journalSearch').val());
}
async function runSteps() {   // Show all is at it as files are added: nothing twice, nothing missing
    var c, n;
    await many(3000); await notesTab(); press($('.journal-show-all')[0]); n = cards().length; $('#journalTabBtnFiles').trigger('click'); await pick([F('P.pdf'), F('Q.pdf')]); S.addLat = 1; await add();
    await until(function () { return more() === 'none'; }, 8000); await notesTab(); c = cards();
    ok('J-show-all', n === 400 && c.length === 3002 && c.filter(function (x, i) { return c.indexOf(x) !== i; }).length === 0 && c.slice(0, 3).join() === [ids('Q.pdf')[0], ids('P.pdf')[0], 3000].join() && c[3001] === 1, [n, c.length, c.slice(0, 3).join(), c[c.length - 1]].join(' / '));
}
async function runNew() {   // something new to the reader, behind the drawn ones, and files of their own
    await many(450, 'editor'); S.notes.push(mkNote({ ID: 8000, PARENT_ID: '5', CREATED_BY: 'alee', AUTHOR_NAME: 'Ann Lee', NOTE_TEXT: 'new here', CREATED_AT: stamp(451) })); UNSEEN = [8000];
    await closePanel(); await openPanel(); await files(); UNSEEN = [];   // opening it has marked them as read
    await pick([F('N.pdf')]); click('.jf-a-private'); await add(); await notesTab(); var c = cards();
    ok('J-new', c.slice(0, 4).join() === [ids('N.pdf')[0], 5, 8000, 450].join() && newOnes() === '8000', c.slice(0, 4).join() + ' new ' + newOnes());
    ok('J-private', /Private/.test($('#journalNotesList .journal-note[data-note-id="' + ids('N.pdf')[0] + '"]').text()), $('#journalNotesList .journal-note').first().text().slice(0, 80));
}
runAll([runBehind, runLostMany, runFilter, runSteps, runNew]);
