// (2026-12-26, addfiles) "Add files" on the Files tab, the form: the tab in every journal, files picked, dropped and pasted, those that cannot be added, the row
// a file goes on (typed for, or by its name), its type and dates, its note and the people it names, "Use the same", leaving out, Cancel and Undo, the panel
// closed and opened with files in the form, the keyboard's place. What is sent, and how: client_addsend_tests.js.
//   py -3 client_add.py --tests client_add_tests.js [--app <app dir>]
var clicked = 0, _nativeInput = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () { if (this.type === 'file') clicked++; else _nativeInput.call(this); };
function empty() { return say('#jfLiveList > .is-none'); }
function esc1() { return Penumbra.journalFilesEscape(); }

async function runTab() {
    await start('reader', 0, 0);
    ok('AF-tab-always', $('#journalTabBtnFiles').is(':visible') && $('#journalTabBtnFiles').attr('title') === 'No files yet: add the first one here' && $('#journalTabBtnFiles').text() === 'Files' && views() === 'On notes* | Deleted files', $('#journalTabBtnFiles').attr('title') + ' / ' + views());
    ok('AF-empty-words', empty() === 'No files here yet. Use Add files, or drag some here.' && $('#jfAddBtn').is(':visible') && $('#jfAddBtn').text() === 'Add files', empty());
    clicked = 0; click('#jfAddBtn');
    ok('AF-button-opens-the-file-box', clicked === 1 && $('#jfAddFile')[0].multiple === true && $('#jfAddFile').attr('accept') === Penumbra.journalAttachAccept && $('#jfAddFile').attr('accept').length > 20 && form() === 'none', clicked + ' ' + $('#jfAddFile').attr('accept'));
    // the list not read yet, and one that cannot be read
    await closePanel(); window.Penumbra.journalReportId = 'rpt7'; S.lat = function (q) { return q.action === 'list' ? 3000 : 5; };
    PenumbraJournal.open(); await wait(60); await files(); var w = empty();
    await wait(3200); var w2 = empty(); S.lat = 5;
    ok('AF-list-on-its-way', w === 'Loading\u2026' && /^No files here yet/.test(w2), w + ' / ' + w2);
    await closePanel(); window.Penumbra.journalReportId = 'rpt8'; S.fail = function (q) { return q.action === 'list' ? { status: 500, json: { status: 'error', message: 'x' } } : null; };
    await openPanel(); await files(); w = empty(); S.fail = null; await PenumbraJournal.reload(); await wait(80);
    ok('AF-list-not-read', w === 'The files could not be loaded.' && /^No files here yet/.test(empty()), w + ' / ' + empty());
    await start('admin', 0, 2);
    ok('AF-deleted-only-opens-where-files-are-added', /^On notes\*/.test(views()) && /Deleted files 2/.test(views()) && $('#journalTabBtnFiles').attr('title').indexOf('2 deleted') >= 0, views() + ' ' + $('#journalTabBtnFiles').attr('title'));
    click('#jfView-del'); var seen = $('#jfAddBtn').is(':visible'); await pick([F('a.pdf')]);
    ok('AF-from-another-view', seen && /^On notes\*/.test(views()) && form() === 'a.pdf', seen + ' ' + views() + ' ' + form());
}
async function runPick() {
    await start('reader', 1, 0);
    $('#jfAddBtn')[0].focus();
    await pick([F('One.pdf', 1300), F('Two.xlsx', 48 * 1024)]);
    ok('AF-two-files', form() === 'One.pdf,Two.xlsx' && A(0).find('.jf-size').text() === '1.3 KB' && A(1).find('.jf-size').text() === '48 KB' && go() === 'Add 2 files' && say('#jfAddSlot .jf-a-cancel') === 'Cancel', form() + ' ' + A(0).find('.jf-size').text() + ' ' + go());
    ok('AF-first-box-has-the-keyboard', here() === 'jf-a-row@0' && $('#jfAnnounce').text() === '2 files are in the form.', here() + ' / ' + $('#jfAnnounce').text());
    TOUCH = true; await pick([F('Touch.pdf')]); TOUCH = false;
    ok('AF-no-keyboard-on-a-touch-screen', here() === 'jf-a-file@2', here()); click(A(2).find('.jf-a-x')); await wait(20);
    ok('AF-names-for-readers-who-listen', A(0).attr('role') === 'group' && A(0).attr('aria-label') === 'One.pdf' && A(1).find('.jf-a-x').attr('aria-label') === 'Leave out Two.xlsx' && $('.jf-add').attr('role') === 'region' && box(0).getAttribute('role') === 'combobox', A(0).attr('aria-label'));
    var f = F('Two.xlsx', 48 * 1024, { lm: 777 });
    await pick([f, F('Two.xlsx', 48 * 1024, { lm: 777 }), F('Three.pdf')]);
    ok('AF-the-same-file-once', form() === 'One.pdf,Two.xlsx,Two.xlsx,Three.pdf' && go() === 'Add 4 files' && say('.jf-a-no') === '\u201cTwo.xlsx\u201d is in the form already.', form() + ' ' + say('.jf-a-no'));
    var g = F('Same.pdf', 700, { lm: 778 }); await pick([g]); await pick([f, g]); var tw = say('.jf-a-no'); click(A(4).find('.jf-a-x')); await wait(20);
    ok('AF-the-same-files-once', tw === '2 of these files are in the form already.' && form() === 'One.pdf,Two.xlsx,Two.xlsx,Three.pdf', tw + ' ' + form());
    await pick([F('macro.xlsm'), big('huge.pdf', 101 * 1048576), F('nothing.pdf', 0), F('Four.pdf')]);
    var no = say('.jf-a-no');
    ok('AF-refused-ones-named', form() === 'One.pdf,Two.xlsx,Two.xlsx,Three.pdf,Four.pdf' && /macro\.xlsm.*does not take/.test(no) && /huge\.pdf.*too large \(max 100 MB\)/.test(no) && /nothing\.pdf.*is empty/.test(no) && $('.jf-a-no').attr('role') === 'alert', no);
    // they stand over the form in a low window: they can be put away, and the next ones are shown again
    var cx = $('.jf-a-no-x'), c1 = cx.is(':visible') + ' ' + cx.attr('aria-label'), c2 = $('.jf-a-foot')[0].offsetHeight; click(cx); await wait(20);
    c1 += [say('.jf-a-no'), cx.is(':visible'), here(), $('.jf-a-foot')[0].offsetHeight < c2 - 10, $('.jf-add')[0].style.getPropertyValue('--jf-a-foot') === $('.jf-a-foot')[0].offsetHeight + 'px', form()].join('|'); await pick([F('macro.xlsm')]);
    ok('AF-words-put-away', c1 === 'true Close this message|false|jf-a-go|true|true|One.pdf,Two.xlsx,Two.xlsx,Three.pdf,Four.pdf' && /^macro\.xlsm.*does not take/.test(say('.jf-a-no').replace(/\u201c|\u201d/g, '')) && cx.is(':visible'), c1 + ' / ' + say('.jf-a-no') + ' ' + cx.is(':visible'));
    await pick([F('Five.pdf')]);
    ok('AF-refused-words-go-with-the-next', say('.jf-a-no') === '' && go() === 'Add 6 files', say('.jf-a-no') + ' ' + go());
    var many = []; for (var i = 0; i < 46; i++) many.push(F('m' + i + '.pdf'));
    await pick(many);
    ok('AF-fifty-at-most', $('.jf-a-file').length === 50 && /At most 50 files at a time: 2 were left out\. Add them after these\./.test(say('.jf-a-no')), $('.jf-a-file').length + ' ' + say('.jf-a-no'));
    await start('reader', 0, 0);
    await pick([F('macro.xlsm'), F('nothing.pdf', 0)]);
    ok('AF-none-can-be-added', form() === 'none' && /macro\.xlsm.*nothing\.pdf/.test(line()) && /^No files here yet/.test(empty()), form() + ' / ' + line());
    await pick([F('<b>x</b> & "y".pdf')]);
    ok('AF-a-name-is-text', A(0).find('.jf-name').text() === '<b>x</b> & "y".pdf' && !A(0).find('.jf-name b').length && A(0).attr('aria-label') === '<b>x</b> & "y".pdf' && empty() === '' && go() === 'Add file', A(0).find('.jf-name').html());
    // a file of that name is there
    await start('admin', 2, 0); await pick([F('doc 1.PDF'), F('Other.pdf')]);
    ok('AF-a-file-of-that-name', /A file with this name is here already\. For a newer copy of it, use New version in its menu instead\./.test(say(A(0).find('.jf-a-twin'))) && say(A(1).find('.jf-a-twin')) === '', say(A(0).find('.jf-a-twin')));
    S.notes[1].SCOPE = 'row'; S.notes[1].ROW_KEY = 'IRB-7'; S.notes[1].CREATED_BY = 'lee'; user('reader'); await PenumbraJournal.reload(); await wait(80); await pick([F('Doc 2.pdf')]);
    var t0 = say(A(2).find('.jf-a-twin')); await takeRow(2, 'irb-7');
    ok('AF-a-file-of-that-name-on-the-row', t0 === '' && say(A(2).find('.jf-a-twin')) === 'A file with this name is on this row already.', t0 + ' / ' + say(A(2).find('.jf-a-twin')));
}
async function runRow() {
    await start('reader', 0, 0);
    await pick([F('IACUC-21-123 signed.pdf'), F('Budget.xlsx')]);
    ok('AF-row-by-its-name', rowOf(0) === 'IACUC-21-123 (name)' && rowOf(1) === 'box:' && A(0).find('.jf-a-pill .pnb-pill-name').text() === 'IACUC-21-123 \u00b7 Smith, Anna \u00b7 Housing of mice \u00b7 Approved' && /^PROTOCOL: IACUC-21-123\nPI: Smith, Anna/.test(A(0).find('.jf-a-pill').attr('title')), rowOf(0) + ' / ' + rowOf(1) + ' ' + A(0).find('.jf-a-pill').attr('title'));
    await typeRow(1, 'smith');
    ok('AF-list-opens', list(1) === 'IACUC-21-123*' && box(1).getAttribute('aria-expanded') === 'true' && box(1).getAttribute('aria-activedescendant') === A(1).find('.jf-a-hit')[0].id && /^1 row\. /.test($('#jfAnnounce').text()), list(1) + ' ' + $('#jfAnnounce').text());
    key('Enter', box(1)); await wait(20);
    ok('AF-enter-picks', rowOf(1) === 'IACUC-21-123' && here() === 'jf-a-note@1', rowOf(1) + ' ' + here());
    click(A(1).find('.jf-a-unrow')); await wait(20);
    ok('AF-off-the-row', rowOf(1) === 'box:' && here() === 'jf-a-row@1', rowOf(1) + ' ' + here());
    await typeRow(1, 'prj');
    var l0 = list(1); key('ArrowDown', box(1)); key('ArrowDown', box(1)); var l1 = list(1); key('ArrowUp', box(1)); key('ArrowUp', box(1)); key('ArrowUp', box(1)); var l2 = list(1);
    ok('AF-arrows', /^PRJ-500\*,PRJ-501,/.test(l0) && /PRJ-507 \[More rows match: type more\.\]$/.test(l0) && /PRJ-501,PRJ-502\*/.test(l1) && /PRJ-507\* /.test(l2) && $('.jf-a-hit[aria-selected="true"]').length === 1 && box(1).getAttribute('aria-activedescendant') === A(1).find('.jf-a-hit.is-on')[0].id && /^8 or more rows\./.test($('#jfAnnounce').text()), l0 + ' / ' + l1 + ' / ' + l2);
    var t = esc1(), l3 = list(1), v3 = rowOf(1), t2 = esc1();
    ok('AF-escape-shuts-the-list-only', t === true && l3 === 'shut' && v3 === 'box:prj' && t2 === false && box(1).getAttribute('aria-expanded') === 'false' && !box(1).hasAttribute('aria-activedescendant'), t + ' ' + l3 + ' ' + v3 + ' ' + t2);
    key('ArrowDown', box(1)); await wait(60);
    ok('AF-arrow-opens-it-again', /^PRJ-500\*/.test(list(1)), list(1));
    // the pointer lights a row and picks it, the box keeping the keyboard till then
    var hit = A(1).find('.jf-a-hit')[3], md = new MouseEvent('mousedown', { bubbles: true, cancelable: true }); hit.dispatchEvent(new MouseEvent('mousemove', { bubbles: true })); var lit = list(1);
    var kept = !hit.dispatchEvent(md); HTMLElement.prototype.click.call(hit); await wait(20);
    ok('AF-picked-with-the-mouse', /PRJ-503\*/.test(lit) && (lit.match(/\*/g) || []).length === 1 && kept && rowOf(1) === 'PRJ-503', lit + ' ' + kept + ' ' + rowOf(1));
    click(A(1).find('.jf-a-unrow')); await wait(20);
    // Tab: picks what the reader chose in the list, or the only row; else it goes on, and what is typed stays
    await typeRow(1, 'prj'); var p1 = key('Tab', box(1)); var s1 = rowOf(1); await typeRow(1, 'prj'); key('ArrowDown', box(1)); var p2 = key('Tab', box(1)); await wait(20); var s2 = rowOf(1);
    click(A(1).find('.jf-a-unrow')); await wait(20); await typeRow(1, 'irb'); var p3 = key('Tab', box(1)); await wait(20); var s3 = rowOf(1);
    ok('AF-tab', p1 === false && s1 === 'box:prj' && p2 === true && s2 === 'PRJ-501' && p3 === true && s3 === 'IRB-7' && here() === 'jf-a-note@1', [p1, s1, p2, s2, p3, s3, here()].join(' '));
    click(A(1).find('.jf-a-unrow')); await wait(20);
    var back = key('Tab', box(1), { shiftKey: true });
    await typeRow(1, 'zebra');
    ok('AF-no-row-matches', back === false && list(1) === ' [No row the report shows matches \u201czebra\u201d.]' && $('#jfAnnounce').text().indexOf('No row matches.') === 0 && key('Enter', box(1)) === true && rowOf(1) === 'box:zebra', list(1));
    // left with the very key typed: that row; the keyboard stays where the reader put it
    await typeRow(1, 'irb-7'); A(1).find('.jf-a-note')[0].focus(); await wait(20);
    ok('AF-the-very-key-typed-and-left', rowOf(1) === 'IRB-7' && here() === 'jf-a-note@1', rowOf(1) + ' ' + here());
    click(A(1).find('.jf-a-unrow')); await wait(20); box(1).value = 'irb-7'; box(1).dispatchEvent(new Event('input', { bubbles: true })); A(1).find('.jf-a-x')[0].focus(); await wait(300);
    ok('AF-left-before-it-was-looked-for', rowOf(1) === 'IRB-7' && here() === 'jf-a-x@1' && list(1) === 'shut', rowOf(1) + ' ' + here());
    click(A(1).find('.jf-a-unrow')); await wait(20); await typeRow(1, 'smit'); A(1).find('.jf-a-note')[0].focus(); await wait(300);
    ok('AF-words-typed-and-left', rowOf(1) === 'box:smit' && list(1) === 'shut', rowOf(1) + ' ' + list(1));
    // emptied: the list goes
    await typeRow(1, 'smit'); var a = list(1); await typeRow(1, '');
    ok('AF-emptied', a !== 'shut' && list(1) === 'shut', a + ' ' + list(1));
    // the reader was in the box before the name was looked up: it stays theirs
    var named = Penumbra.journalRows.named, held; Penumbra.journalRows.named = function (n, then) { held = then; return function () { held = null; }; };
    await pick([F('IRB-7 late.pdf')]); box(2).value = 'x'; if (held) held('IRB-7'); var h1 = rowOf(2); held = null;
    await pick([F('IRB-7 later.pdf')]); var h2 = held; await typeRow(3, 'smith'); var stopped = held === null;
    await pick([F('IRB-7 last.pdf')]); var h3 = held; click(A(4).find('.jf-a-x')); await wait(20);
    ok('AF-name-looked-up-too-late', h1 === 'box:x' && typeof h2 === 'function' && stopped && typeof h3 === 'function' && held === null, [h1, typeof h2, stopped, typeof h3, held].join(' '));
    Penumbra.journalRows.named = named;
    // what a row shows is text, whatever is in it
    await start('reader', 0, 0); setRows(COLS, [['A&B-1 &lt;i&gt;', 'R&amp;D &lt;b&gt;x&lt;/b&gt;', 'T "q"', 'S']]); await pick([F('A.pdf')]); await typeRow(0, 'a&b');
    var li = A(0).find('.jf-a-hit'), lt = li.text(); key('Enter', box(0)); await wait(20);
    ok('AF-a-row-is-text', li.length === 1 && lt === 'A&B-1 <i>R&D <b>x</b> \u00b7 T "q" \u00b7 S' && /^A&B-1 <i> \u00b7 R&D <b>x<\/b> \u00b7 T "q" \u00b7 S/.test(A(0).find('.jf-a-pill').text()) && /PI: R&D <b>x<\/b>\nTITLE: T "q"/.test(A(0).find('.jf-a-pill').attr('title')) && A(0).find('.jf-a-unrow').attr('aria-label') === 'Take the file off the row A&B-1 <i>', lt + ' / ' + A(0).find('.jf-a-pill').text() + ' / ' + A(0).find('.jf-a-pill').attr('title'));
    await typeRowOff(0); await typeRow(0, '<u>z'); ok('AF-what-is-typed-is-text', /\u201c<u>z\u201d/.test(list(0)) && !A(0).find('.jf-a-rows u').length, list(0));
    // why none can be picked; and once one can, with the name looked at then
    await start('reader', 0, 0); setKeyDirty(true); await pick([F('IRB-7.pdf')]);
    var w1 = rowOf(0), k1 = here(); setKeyDirty(false); $('.jf-a-go')[0].focus(); await wait(60); var g1 = rowOf(0); $('.jf-a-cancel')[0].focus(); await wait(60);
    ok('AF-why-no-row', /^Whole report\. Save the report first/.test(w1) && k1 === 'jf-a-note@0' && g1 === w1 && rowOf(0) === 'IRB-7 (name)', w1 + ' ' + k1 + ' ' + g1 + ' ' + rowOf(0));
    await start('reader', 0, 0); window._penumbraJournalRowNotes = false; await pick([F('IRB-7.pdf')]); w1 = rowOf(0); window._penumbraJournalRowNotes = true;
    ok('AF-no-row-notes-no-line', w1 === 'no row', w1);
}
async function runDoc() {
    await start('editor', 0, 0, true);
    await pick([F('A.pdf'), F('B.pdf'), F('IRB-7 C.pdf')]);
    ok('AF-type-first', here() === 'journal-doc-type@0' && A(0).find('.journal-doc-type option').length === 3 && A(0).find('.journal-doc-date, .journal-doc-exp').length === 2 && A(0).find('.jf-a-l').map(function () { return $(this).text(); }).get().join() === 'Type,Row,Note', here());
    await type(0, 'Protocol'); await day(0, 'date', '12/1/2026');
    ok('AF-expires-by-its-type', dayOf(0) === '2026-12-01' && dayOf(0, 'exp') === '2029-12-01' && /Expires 3 years after/.test(A(0).find('.journal-doc-hint').text()), dayOf(0) + ' ' + dayOf(0, 'exp') + ' ' + A(0).find('.journal-doc-hint').text());
    ok('AF-nothing-for-others-with-one', (function () { var x = A(0).find('.jf-a-all')[0]; return !x.hidden; })());
    ok('AF-the-same-for-others', say(A(0).find('.jf-a-all')) === 'Use the same for the other 2 files' && say(A(1).find('.jf-a-all')) === '', say(A(0).find('.jf-a-all')));
    await takeRow(0, 'prj-503'); await note(0, 'For the file');
    click('.jf-a-all'); await wait(20);
    ok('AF-same-given', [1, 2].every(function (k) { return typeOf(k) === 'Protocol' && dayOf(k) === '2026-12-01' && dayOf(k, 'exp') === '2029-12-01' && noteOf(k) === 'For the file'; }) && rowOf(1) === 'PRJ-503' && rowOf(2) === 'IRB-7 (name)' && /Used for 2 other files\. What one of them has of its own stays\./.test($('#jfAnnounce').text()), [1, 2].map(function (k) { return [typeOf(k), dayOf(k), dayOf(k, 'exp'), noteOf(k), rowOf(k)].join(); }).join(' / ') + ' ' + $('#jfAnnounce').text());
    // what a reader set for one of them stays; what was only given follows
    await type(1, 'Budget'); await day(1, 'exp', '1/2/2030'); await note(2, 'Its own');
    await type(0, 'Budget'); await day(0, 'date', '12/2/2026'); await day(0, 'exp', '3/4/2031'); await note(0, 'New words'); click(A(0).find('.jf-a-unrow')); await wait(20);
    click('.jf-a-all'); await wait(20);
    ok('AF-same-again-follows', dayOf(1) === '2026-12-02' && dayOf(1, 'exp') === '2030-01-02' && noteOf(1) === 'New words' && rowOf(1) === 'box:' && typeOf(2) === 'Budget' && dayOf(2, 'exp') === '2031-03-04' && noteOf(2) === 'Its own' && rowOf(2) === 'IRB-7 (name)', [1, 2].map(function (k) { return [typeOf(k), dayOf(k), dayOf(k, 'exp'), noteOf(k), rowOf(k)].join(); }).join(' / '));
    await start('editor', 0, 0, true); await pick([F('A.pdf'), F('B.pdf')]); click('.jf-a-all');
    ok('AF-same-of-nothing', /Fill in this file first/.test(err(0)) && say(A(0).find('.jf-a-all')) === 'Use the same for the other file', err(0));
    // an expiry typed for one of them stays, though its type and its day come from the first
    await start('editor', 0, 0, true); await pick([F('A.pdf'), F('B.pdf')]); await day(1, 'exp', '1/2/2030'); await type(0, 'Protocol'); await day(0, 'date', '12/1/2026'); click('.jf-a-all'); await wait(20);
    ok('AF-same-but-its-own-expiry', typeOf(1) === 'Protocol' && dayOf(1) === '2026-12-01' && dayOf(1, 'exp') === '2030-01-02' && /Used for the other file\. What it has of its own stays\./.test($('#jfAnnounce').text()), [typeOf(1), dayOf(1), dayOf(1, 'exp'), $('#jfAnnounce').text()].join(' / '));
    // the list of types is another meanwhile: what is picked stays picked
    await start('editor', 0, 0, true); await pick([F('A.pdf'), F('B.pdf')]);
    await type(0, 'Protocol'); await type(1, 'Budget'); await day(1, 'date', '12/1/2026');
    await closePanel(); S.types = [{ name: 'Budget', group: '', months: 12 }, { name: 'Letter', group: '', months: null }]; await openPanel(); await files(); await wait(80);
    ok('AF-types-changed-meanwhile', form() === 'A.pdf,B.pdf' && typeOf(0) === 'Protocol' && typeOf(1) === 'Budget' && dayOf(1) === '2026-12-01' && A(1).find('.journal-doc-type option').length === 3 && A(0).find('.journal-doc-type option').length === 4, typeOf(0) + ' ' + typeOf(1) + ' ' + A(0).find('.journal-doc-type option').length + ' ' + A(1).find('.journal-doc-type option').length);
    // no types on the report: no boxes; then they come
    await start('editor', 0, 0); await pick([F('A.pdf')]); var n0 = typeOf(0); S.types = clone(TYPES); await PenumbraJournal.reload(); await wait(80);
    ok('AF-types-come', n0 === 'none' && typeOf(0) === '-' && here() === 'jf-a-row@0', n0 + ' ' + typeOf(0) + ' ' + here());
}
async function runWho() {
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]);
    var n = A(0).find('.jf-a-note')[0]; n.focus(); await note(0, 'See @an'); await wait(400);
    var dd = $('.journal-mention-dropdown:visible li').map(function () { return $(this).text(); }).get().join(); key('Enter', n); await wait(500);
    ok('AF-people', dd === 'Ann Lee' && $(n).find('.journal-mention-pill').attr('data-uid') === 'alee' && say('.jf-a-who') === 'Ann Lee gets an email.' && acts('check_access').pop().users === 'alee', dd + ' / ' + say('.jf-a-who') + ' / ' + acts('check_access').map(function (q) { return q.users; }).join());
    await note(1, 'And @alee, @bkim and @zout'); await wait(300);
    ok('AF-who-gets-an-email', say('.jf-a-who') === 'Ann Lee, Bo Kim get an email for each file that mentions them. Zed Outside is not on the access list: no email, and no way to open the report.' || /Ann Lee and Bo Kim get an email for each file that mentions them\. Zed Outside is not on the access list/.test(say('.jf-a-who')), say('.jf-a-who'));
    click('.jf-a-private'); await wait(20);
    ok('AF-private-words', /^Only you, and the people a file\u2019s note mentions, will see that file\./.test(say('.jf-a-who')) && Penumbra.journalPrivate.pref() === true && $('.jf-a-foot .jf-a-priv').length === 1, say('.jf-a-who'));
    await note(0, 'x'); await note(1, 'y'); ok('AF-private-alone', say('.jf-a-who') === 'Only you will see them.', say('.jf-a-who'));
    click(A(1).find('.jf-a-x')); await wait(20); ok('AF-private-one', say('.jf-a-who') === 'Only you will see it.' && go() === 'Add file' && here() === 'jf-a-x@0', say('.jf-a-who') + ' ' + here());
    // the box as it was left, for the next form
    click('.jf-a-cancel'); await pick([F('C.pdf')]); var was = $('.jf-a-private').prop('checked'); click('.jf-a-private'); click('.jf-a-cancel'); await pick([F('D.pdf')]);
    ok('AF-private-remembered', was === true && $('.jf-a-private').prop('checked') === false, was + ' ' + $('.jf-a-private').prop('checked'));
    var me = penumbra_vars.currentUserKey; await note(0, 'me @' + me); ok('AF-not-myself', say('.jf-a-who') === '', say('.jf-a-who'));
    // the journal is off: who really gets an email
    await note(0, 'See @alee'); var on = say('.jf-a-who'), pv = window.Penumbra.journalAdminPeek; window.Penumbra.journalAdminPeek = function () { return true; }; await note(0, 'See @alee now'); var off = say('.jf-a-who'); window.Penumbra.journalAdminPeek = pv; await note(0, '');
    ok('AF-journal-off-words', on === 'Ann Lee gets an email.' && off === 'Ann Lee gets an email. The journal is off: only administrators and this report\u2019s editors are emailed.', on + ' / ' + off);
    // Ctrl+Enter in a note adds
    key('Enter', A(0).find('.jf-a-note')[0], { ctrlKey: true }); await idle(); ok('AF-ctrl-enter', adds().length === 1 && form() === 'none', adds().length + ' ' + form());
    // an image pasted into a note is one more file; pasted text is text
    await start('reader', 0, 0); await pick([F('A.pdf')]); n = A(0).find('.jf-a-note')[0]; n.focus();
    var d = dt([F('image.png', 500, { type: 'image/png' })]); n.dispatchEvent(pasteEvent(d)); await wait(60);
    ok('AF-image-pasted', /^A\.pdf,pasted-\d{4}-\d\d-\d\d.*\.png$/.test(form()), form());
}
async function runOut() {
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('IRB-7 C.pdf')]);
    click(A(1).find('.jf-a-x')); await wait(20);
    ok('AF-left-out', form() === 'A.pdf,IRB-7 C.pdf' && here() === 'jf-a-x@1' && $('#jfAnnounce').text() === 'B.pdf is left out.', form() + ' ' + here());
    await note(0, 'kept words'); await typeRow(0, 'smi');
    click('.jf-a-cancel'); await wait(20);
    ok('AF-cancel', form() === 'none' && line() === '2 files were taken out of the form, not added. Undo' && at() === 'jfAddBtn' && /^No files here yet/.test(empty()) && adds().length === 0, form() + ' ' + line() + ' ' + at());
    click('.jf-a-undo'); await wait(20);
    ok('AF-undo', form() === 'A.pdf,IRB-7 C.pdf' && noteOf(0) === 'kept words' && rowOf(0) === 'box:smi' && rowOf(1) === 'IRB-7 (name)' && line() === null && here() === 'jf-a-go' && empty() === '', form() + ' ' + noteOf(0) + ' ' + rowOf(0) + ' ' + line() + ' ' + here());
    await note(0, 'words again'); await add();
    ok('AF-undone-form-still-checks', /Pick the row from the list/.test(err(0)) && adds().length === 0, err(0));
    click(A(0).find('.jf-a-x')); click(A(0).find('.jf-a-x')); await wait(20);
    ok('AF-last-one-out-is-cancel', form() === 'none' && /^\u201cIRB-7 C\.pdf\u201d was taken out of the form, not added\. Undo$/.test(line()), line());
    await pick([F('New.pdf')]); await wait(20);   // (client_addwalk_tests.js found it: the word stayed in the line, and did nothing)
    ok('AF-undo-after-a-new-form', $('.jf-a-undo').length === 0 && form() === 'New.pdf' && line() === null, $('.jf-a-undo').length + ' ' + form() + ' ' + line());
    click('.jf-a-cancel'); await closePanel(); await openPanel(); await files(); ok('AF-cancelled-is-gone', form() === 'none' && line() === null, form() + ' ' + line());
    // the Undo from another tab brings its own
    await pick([F('T.pdf')]); click('.jf-a-cancel'); click('#journalTabBtnNotes'); await wait(20); click('.jf-a-undo'); await wait(20);
    ok('AF-undo-opens-the-tab', form() === 'T.pdf' && $('#journalTabFiles').is(':visible') && here() === 'jf-a-go', form() + ' ' + here());
}
async function runAway() {   // the panel closed and opened, the page left, the report another
    await start('reader', 0, 0); await pick([F('A.pdf'), F('IRB-7.pdf')]); await note(0, 'typed'); T.toasts = [];
    await closePanel();
    ok('AF-closed-with-files-in-it', T.toasts.length === 1 && T.toasts[0] === '2 files are still in the form on the journal\u2019s Files tab, not added yet. Open the journal to add them.', T.toasts.join(' / '));
    await openPanel(); var l = line(); await files();
    ok('AF-opened-again', form() === 'A.pdf,IRB-7.pdf' && noteOf(0) === 'typed' && rowOf(1) === 'IRB-7 (name)' && l === '2 files are still in the form on the journal\u2019s Files tab, not added yet.', form() + ' ' + noteOf(0) + ' ' + l);
    click(A(1).find('.jf-a-x')); T.toasts = []; await closePanel(); await openPanel(); await files();
    ok('AF-closed-again-said-again', T.toasts.length === 1 && T.toasts[0] === '\u201cA.pdf\u201d is still in the form on the journal\u2019s Files tab, not added yet. Open the journal to add it.', T.toasts.join(' / '));
    var e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); var asks = e.defaultPrevented; click('.jf-a-cancel'); e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e);
    ok('AF-leaving-the-page-asks', asks === true && e.defaultPrevented === false, asks + ' ' + e.defaultPrevented);
    T.toasts = []; await closePanel(); await openPanel(); await files(); ok('AF-nothing-in-it-nothing-said', T.toasts.length === 0 && line() === null, T.toasts.join() + line());
    // Save as Copy with the panel open: the form goes along, the other report's list does not
    await start('reader', 3, 0); await pick([F('A.pdf')]); S.notes = []; window.Penumbra.journalReportId = 'rpt2'; S.lat = function (q) { return q.action === 'list' ? 500 : 5; }; PenumbraJournal.reset(); await files(); var n0 = names().length; await wait(700); S.lat = 5;
    await add();
    ok('AF-save-as-copy', n0 === 0 && adds().length === 1 && adds()[0].report_id === 'rpt2' && form() === 'none', n0 + ' ' + (adds()[0] || {}).report_id);
    // typed for nobody: Escape gives the panel's own order - the list, then the panel
    await start('reader', 1, 0); await pick([F('A.pdf')]); $('#jfFilter')[0].focus(); $('#jfFilter').val('Doc').trigger('input'); await wait(200); await typeRow(0, 'smi'); var e1 = esc1(), v1 = $('#jfFilter').val(), e2 = esc1();
    ok('AF-escape-in-turn', e1 === true && v1 === 'Doc' && list(0) === 'shut' && e2 === false, e1 + ' ' + v1 + ' ' + e2);
}
// How it looks: what must be seen is, in the panel and on a phone
var _cv = document.createElement('canvas'), _cx; _cv.width = _cv.height = 1; _cx = _cv.getContext('2d', { willReadFrequently: true });
function lum(cs) { _cx.fillStyle = '#fff'; _cx.fillRect(0, 0, 1, 1); cs.forEach(function (c) { _cx.fillStyle = c; _cx.fillRect(0, 0, 1, 1); }); var m = Array.prototype.slice.call(_cx.getImageData(0, 0, 1, 1).data, 0, 3).map(function (x) { x = x / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; }
function contrast(el) { var g, cs = []; for (g = el; g; g = g.parentElement) cs.unshift(getComputedStyle(g).backgroundColor); var b = lum(cs), a = lum(cs.concat(getComputedStyle(el).color)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }   // over every ground behind it
function rect(el) { return el.getBoundingClientRect(); }
async function runLook() {
    await start('editor', 3, 0, true);
    await pick([F('Subaward agreement amendment 3 - fully executed 2026-11-30 and a very long tail that goes on and on until nobody reads it any more, not even here at all.pdf'), F('B.pdf'), F('IRB-7 C.pdf'), F('D.pdf'), F('E.pdf')]);
    var b = $('#journalFilesBody')[0], add = $('.jf-add')[0], h = A(0).find('.jf-a-head')[0], x = A(0).find('.jf-a-x')[0], n = A(0).find('.jf-name')[0], foot = $('.jf-a-foot')[0];
    ok('AL-long-name', rect(h).height < 32 && rect(x).right <= rect(add).right && rect(x).width >= 24 && rect(n).right <= rect(A(0).find('.jf-size')[0]).left && b.scrollWidth <= b.clientWidth, rect(h).height + ' ' + rect(x).right + ' in ' + rect(add).right + ' ' + b.scrollWidth + ' in ' + b.clientWidth);
    var ls = A(0).find('.jf-a-l').get().filter(function (e) { return /^(?:Type|Row|Note)$/.test($(e).text()); }), bx = [A(0).find('.journal-doc-type')[0], box(0), A(0).find('.jf-a-note')[0]];
    ok('AL-one-column-of-labels', ls.length === 3 && ls.every(function (e) { return Math.abs(rect(e).left - rect(ls[0]).left) < 1; }) && bx.every(function (e) { return Math.abs(rect(e).left - rect(bx[0]).left) < 1 && rect(e).height >= 24 && rect(e).height <= 32; }), ls.map(function (e) { return rect(e).left; }).join() + ' / ' + bx.map(function (e) { return rect(e).left + 'x' + rect(e).height; }).join());
    b.scrollTop = 0; await wait(20); var fr = rect(foot), br = rect(b), under = document.elementFromPoint(fr.left + 60, fr.top + 4);
    ok('AL-foot-in-sight', b.scrollHeight > b.clientHeight + 40 && fr.bottom <= br.bottom + 1 && fr.bottom > br.bottom - 24 && foot.contains(under) && !/^(?:transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(foot).backgroundColor), fr.top + '-' + fr.bottom + ' of ' + br.bottom + ' ' + getComputedStyle(foot).backgroundColor);
    // the boxes the keyboard goes to are not under it
    var hid = $('.jf-a-file').find('select, input, .jf-a-note, button').filter(':visible').get().filter(function (e) { b.scrollTop = 0; e.focus(); var r = rect(e), f = rect(foot); return r.bottom > f.top + 1; });
    ok('AL-nothing-focused-under-the-foot', hid.length === 0, hid.map(function (e) { return e.className; }).join(' | '));
    await typeRow(0, 'prj'); var ul = A(0).find('.jf-a-rows')[0], hs = A(0).find('.jf-a-hit').get(), third = rect(hs[2]), top = document.elementFromPoint(third.left + 30, third.top + third.height / 2);
    ok('AL-list-over-the-rest', !!top && hs[2].contains(top) && rect(ul).width >= rect(box(0)).width - 1 && rect(ul).right <= rect(add).right + 1, top && top.className);
    ok('AL-lit-row-can-be-read', contrast(A(0).find('.jf-a-hit.is-on .jf-a-hit-k')[0]) >= 4.5 && contrast(A(0).find('.jf-a-hit.is-on .jf-a-hit-r')[0]) >= 4.5 && contrast(A(0).find('.jf-a-hit:not(.is-on) .jf-a-hit-r')[0]) >= 4.5 && getComputedStyle(hs[0]).backgroundColor !== getComputedStyle(hs[1]).backgroundColor, contrast(A(0).find('.jf-a-hit.is-on .jf-a-hit-r')[0]).toFixed(2));
    key('Enter', box(0)); await wait(20); var p = A(0).find('.jf-a-pill')[0]; ok('AL-the-row-picked', rect(p).height <= 32 && rect(p).right <= rect(add).right && contrast(A(0).find('.pnb-pill-name')[0]) >= 4.5, rect(p).height + ' ' + rect(p).right + ' ' + contrast(A(0).find('.pnb-pill-name')[0]).toFixed(2));
    var end = $('.jf-end')[0], tabs = $('.jf-view:visible').first()[0]; ok('AL-button-at-the-end-of-the-tabs', Math.abs(rect($('#jfAddBtn')[0]).right - rect($('.jf-toolbar')[0]).right) < 1 && Math.abs(rect(add).left - rect($('.jf-toolbar')[0]).left) < 1 && Math.abs(rect(add).right - rect($('.jf-toolbar')[0]).right) < 1 && Math.abs((rect(end).top + rect(end).bottom) - (rect(tabs).top + rect(tabs).bottom)) <= 8, rect($('#jfAddBtn')[0]).right + ' of ' + rect($('.jf-toolbar')[0]).right + ', the form ' + rect(add).left + '-' + rect(add).right);
    // on its way: its boxes are shut, and what they say can still be read
    S.addLat = 3000; click('.jf-a-go'); await wait(50); var off = A(1).find('.jf-a-note')[0];
    ok('AL-shut-boxes-can-be-read', contrast(A(0).find('.jf-a-note')[0]) >= 4.5 && Array.prototype.every.call(A(0).find('.jf-a-l'), function (e) { return contrast(e) >= 4.5; }) && +getComputedStyle(off.closest('.jf-a-file')).opacity === 1 && getComputedStyle(A(0).find('.jf-a-unrow')[0]).visibility === 'hidden', contrast(off).toFixed(2));
    click('.jf-a-cancel'); await done();
    // on a phone: the same markup in a frame that narrow
    await start('editor', 1, 0, true); await pick([F('Subaward agreement amendment 3 - fully executed 2026-11-30.pdf'), F('IRB-7.pdf')]); await typeRow(0, 'prj'); $('#journalTabNotes').prop('hidden', true);
    var f = $('<iframe style="width:375px;height:700px;border:0">').appendTo('body')[0], doc = f.contentDocument, q = function (s) { return doc.querySelector(s); };
    doc.open(); doc.write('<!DOCTYPE html><html><head>' + $('head style').map(function () { return this.outerHTML; }).get().join('') + '</head><body>' + $('#journalLightbox')[0].outerHTML + '</body></html>'); doc.close(); await wait(100);
    var fb = q('#journalFilesBody'), fa = q('.jf-add'), wide = $(fa).find('*').filter(function () { var r = rect(this); return r.width > 0 && r.right > rect(fa).right + 1; }).map(function () { return this.className; }).get();
    ok('AL-phone-no-sideways', fb.clientWidth > 200 && fb.scrollWidth <= fb.clientWidth + 1 && !wide.length && rect(q('.jf-a-rows')).width > 200, fb.scrollWidth + ' in ' + fb.clientWidth + ' ' + wide.join(' | '));
    ok('AL-phone-labels-over-boxes', rect($(fa).find('.jf-a-rowf .jf-a-l')[0]).bottom <= rect(q('.jf-a-row')).top + 1 && rect(q('.jf-a-row')).width > 240 && rect(q('.jf-a-note')).width > 240 && rect(q('.journal-doc-type')).width > 240, rect(q('.jf-a-row')).width + ' ' + rect(q('.jf-a-note')).width + ' ' + rect(q('.journal-doc-type')).width);
    ok('AL-phone-button', rect(q('#jfAddBtn')).width > 60 && rect(q('#jfAddBtn')).right <= rect(fb).right && rect(q('.jf-a-go')).right <= rect(fb).right && rect(q('.jf-a-go')).height >= 24, rect(q('#jfAddBtn')).right + ' ' + rect(fb).right);
    // words about many files that stay out: over the buttons, as wide as the form, and never so high that the files are gone behind them
    var MANY = new Array(30).join('\u201cA file with a long name, which the journal does not take.exe\u201d cannot be added.<br>'), nw = $('.jf-a-no')[0]; nw.hidden = false; nw.innerHTML = MANY; await wait(30);
    var beside = function (n, x, o) { var a = rect(n), b = rect(x), c = rect(o); return b.width === 24 && b.height === 24 && b.left >= a.right + 4 && Math.abs(b.top - a.top) < 5 && b.right <= c.right - 8 && b.right > c.right - 20 ? '' : 'words ' + a.left + '-' + a.right + ' x ' + b.left + '-' + b.right + ' at ' + b.top + ' (' + a.top + ') of ' + c.right; };
    ok('AL-words-their-x', !beside(nw, $('.jf-a-no-x')[0], $('.jf-a-foot')[0]) && contrast($('.jf-a-no-x')[0]) >= 4.5, beside(nw, $('.jf-a-no-x')[0], $('.jf-a-foot')[0]) + ' ' + contrast($('.jf-a-no-x')[0]).toFixed(2));
    ok('AL-words-leave-room', rect(nw).height > 110 && rect(nw).height <= 140 && nw.scrollHeight > nw.clientHeight + 50 && getComputedStyle(nw).overflowY === 'auto' && rect(nw).bottom <= rect($('.jf-a-go')[0]).top + 1, [rect(nw).height, nw.scrollHeight, getComputedStyle(nw).overflowY].join(' ')); nw.hidden = true; nw.innerHTML = '';
    var ft = q('.jf-a-foot'); nw = q('.jf-a-no'); nw.hidden = false; nw.innerHTML = MANY; q('.jf-a-who').textContent = 'Only you will see them.'; await wait(30);
    ok('AL-phone-words-on-the-foot', rect(nw).height > 80 && rect(nw).height <= 104 && nw.scrollHeight > nw.clientHeight + 50 && rect(nw).width > rect(ft).width - 64 && !beside(nw, q('.jf-a-no-x'), ft) && rect(nw).bottom <= rect(q('.jf-a-who')).top + 1 && rect(q('.jf-a-who')).bottom <= rect(q('.jf-a-go')).top + 1 && rect(ft).bottom <= rect(fb).bottom + 2, [rect(nw).height, nw.scrollHeight, rect(nw).width, rect(ft).width, rect(nw).bottom, rect(q('.jf-a-who')).top, rect(q('.jf-a-go')).top, 'foot ' + rect(ft).top + '-' + rect(ft).bottom, 'body ' + rect(fb).top + '-' + rect(fb).bottom].join(' '));
    f.style.height = '400px'; await until(function () { return rect(nw).height < 90; }, 2000); ok('AL-words-in-a-low-window', rect(nw).height > 60 && rect(nw).height <= 82, rect(nw).height); f.style.height = '700px';
    nw.innerHTML = 'Short.'; await wait(30); ok('AL-words-on-a-line-of-their-own', rect(nw).width > rect(ft).width - 64 && !beside(nw, q('.jf-a-no-x'), ft), rect(nw).width + ' of ' + rect(ft).width + ' ' + beside(nw, q('.jf-a-no-x'), ft));
    nw.hidden = true; await wait(30); ok('AL-no-words-no-x', rect(q('.jf-a-no-x')).width === 0 && rect($('.jf-a-no-x')[0]).width === 0, rect(q('.jf-a-no-x')).width);
    $(f).remove(); $('#journalTabNotes').prop('hidden', false);
}
async function runDrop() {
    function drop(fs, el) { el.scrollIntoView({ block: 'nearest' }); var r = el.getBoundingClientRect(), x = r.left + 10, y = r.top + Math.min(10, r.height / 2); el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt(fs) })); return wait(60); }
    await start('editor', 2, 1); await drop([F('A.pdf'), F('B.pdf'), F('IRB-7.pdf')], $('#jfLiveList')[0]);
    ok('AF-dropped', form() === 'A.pdf,B.pdf,IRB-7.pdf' && rowOf(2) === 'IRB-7 (name)', form() + ' ' + rowOf(2));
    await drop([F('C.pdf')], $('.jf-add')[0]); ok('AF-dropped-on-the-form', form() === 'A.pdf,B.pdf,IRB-7.pdf,C.pdf', form());
    await start('editor', 2, 1); click('#jfView-del'); await drop([F('A.pdf')], $('#jfDelWrap')[0]);
    ok('AF-dropped-on-another-view', form() === 'A.pdf' && /^On notes/.test(views()), form() + ' ' + views());
    // a New version form that waits for its file: one file dropped anywhere is that; more are files to add; on the form it is always its
    await start('editor', 2, 0); menu(2, '.jf-nv-btn'); await wait(60); var nv = $('.jf-nvform:visible')[0];
    ok('AF-new-version-form', !!nv, String(!!nv));
    await drop([F('P.pdf'), F('Q.pdf')], $('.jf-toolbar')[0]);
    ok('AF-several-are-files-to-add', form() === 'P.pdf,Q.pdf' && !/P\.pdf/.test(item(2).find('.jf-nvform').text()), form() + ' ' + item(2).find('.jf-nvform').text());
    click('.jf-a-cancel'); await wait(20);
    await drop([F('v2.pdf')], $('.jf-toolbar')[0]); var got = item(2).find('.jf-nvform').text(), f1 = form();
    await drop([F('X.pdf')], $('.jf-toolbar')[0]); var f2 = form(); await drop([F('Y.pdf'), F('Z.pdf')], $('.jf-toolbar')[0]);
    ok('AF-dropped-while-a-version-waits', /v2\.pdf/.test(item(2).find('.jf-nvform').text()) && f1 === 'none' && f2 === 'X.pdf' && form() === 'X.pdf,Y.pdf,Z.pdf', got + ' ' + f1 + ' ' + f2 + ' ' + form());
    // ...and one dropped right on it is its own, also when it has one, and with files being added
    await drop([F('v3.pdf')], item(2).find('.jf-nvform')[0]); var g3 = item(2).find('.jf-nvform').text(), f3 = form(); await drop([F('v4.pdf'), F('v5.pdf')], item(2).find('.jf-nvform')[0]);
    ok('AF-dropped-on-a-version-form', /v3\.pdf/.test(g3) && !/v2\.pdf/.test(g3) && f3 === 'X.pdf,Y.pdf,Z.pdf' && /v4\.pdf/.test(item(2).find('.jf-nvform').text()) && /One file per version: the first one is in the form\./.test(T.toasts.join()) && form() === f3, g3 + ' / ' + f3 + ' / ' + item(2).find('.jf-nvform').text() + ' / ' + form());
    // the Notes tab as before: its box has the file
    await start('editor', 1, 0); click('#journalTabBtnNotes'); await wait(20); await drop([F('N.pdf'), F('M.pdf')], $('#journalComposer')[0]);
    ok('AF-the-note-box-as-before', $('.jf-add').length === 0 && /N\.pdf/.test($('#journalComposer .journal-attach-selected').text()) && /One file per note: the first one is attached\. Add files on the Files tab takes several\./.test($('#journalComposer .journal-attach-selected').text()), $('#journalComposer .journal-attach-selected').text());
    $('#journalComposer .journal-attach-clear').trigger('click');
    // a low window (200 % zoom): the box stays in sight, its list has the room that is left and scrolls
    await start('editor', 1, 0); setRows(COLS, Array.apply(null, Array(30)).map(function (z, i) { return ['ZZ-' + (100 + i), 'P' + i, 'T' + i, 'S']; })); await pick([F('A.pdf')]); await typeRow(0, 'zz');
    var bd = $('#journalFilesBody')[0], ul0 = A(0).find('.jf-a-rows')[0].style.maxHeight; bd.style.height = '190px'; var seq = [], mo = new MutationObserver(function (l) { l.forEach(function (m) { seq.push(m.attributeName); }); });
    mo.observe(A(0).find('.jf-a-rows')[0], { attributes: true, attributeFilter: ['style', 'hidden'] }); await typeRow(0, ''); await typeRow(0, 'zz-1'); mo.disconnect();
    var qb = rect(bd), ql = rect(A(0).find('.jf-a-rows')[0]), qx = rect(box(0)), hits = A(0).find('.jf-a-hit').length; bd.style.height = '';
    ok('AL-list-in-a-low-window', parseInt(ul0, 10) > 200 && hits === 8 && ql.height > 100 && ql.height < 165 && qx.top >= qb.top && ql.bottom <= qb.bottom + 1, JSON.stringify([ul0, hits, ql.height, qb.top, qx.top, ql.top, ql.bottom, qb.bottom]));
    ok('AL-list-has-its-height-first', seq.join() === 'hidden,style,hidden', seq.join());   // Firefox scrolls by the height it has when it shows
}
runAll([runTab, runPick, runRow, runDoc, runWho, runOut, runAway, runDrop, runLook]);
