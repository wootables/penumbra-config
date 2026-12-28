// (2026-12-26, addfiles) "Add files" on the Files tab: what must never go wrong with it. A file meant to be private does not go out for everyone; no file gets
// a type or a day that nobody picked for it; a large file on its way; what is said of files that stay out; and files that are pasted.
// client_addlost_tests.js: a post that got no answer. client_addsend_tests.js: the sending as it goes on any day.
//   py -3 client_add.py --tests client_addsafe_tests.js [--app <app dir>]
async function runPrivate() {
    var JP = Penumbra.journalPrivate, a, b, w;
    // the box is read as the files begin to go: shut from then on, and what it says is what they are sent with
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); only(/C/, NOT); S.addLat = 400; click('.jf-a-go'); await wait(100);
    a = isPriv(); click('.jf-a-private'); await wait(20); b = isPriv(); w = who(); await done();
    ok('AX-private-shut-while-they-go', a === 'off shut' && b === 'off shut' && w === '' && sentPriv() === 'A.pdf:-,B.pdf:-,C.pdf:-' && form() === 'C.pdf' && isPriv() === 'off', [a, b, w, sentPriv(), form(), isPriv()].join(' / '));
    await start('reader', 0, 0); await pick([F('A.pdf'), F('B.pdf')]); click('.jf-a-private'); S.addLat = 400; click('.jf-a-go'); await wait(100); a = isPriv(); w = who(); click('.jf-a-private'); await wait(20); b = isPriv(); await done();
    ok('AX-private-stays-private', a === 'on shut' && b === 'on shut' && w === 'Only you will see them.' && sentPriv() === 'A.pdf:1,B.pdf:1', [a, b, w, sentPriv()].join(' / '));
    // the notes are not read: whether a note can be private here, and how the reader left that box, is not known yet
    var first = async function () { await start('reader', 0, 0); await closePanel(); window.Penumbra.journalReportId = 'rpt' + (++rid); JP.setReady(false); JP.setPref(true); }, rid = 100;   // a report this page has not read yet
    await first(); S.fail = function (q) { return q.action === 'list' ? { status: 500, text: '' } : null; };
    await openPanel(); await files(); await wait(100); await pick([F('A.pdf')]); a = isPriv(); T.ajax = []; await add();
    ok('AX-list-not-read-nothing-goes', a === 'none' && adds().length === 0 && acts('list').length === 1 && no() === 'Nothing was sent: the notes of this report could not be read. They are being read again: press Add in a moment.' && form() === 'A.pdf' && go() === 'Add file', [a, adds().length, acts('list').length, no(), form()].join(' / '));
    S.fail = null; await add(); a = [adds().length, isPriv(), no(), who()].join('|'); await add();
    ok('AX-list-read-then-private', a === '0|on||Only you will see it.' && sentPriv() === 'A.pdf:1', a + ' / ' + sentPriv());
    await first(); S.lat = function (q) { return q.action === 'list' ? 4000 : 5; };
    window.PenumbraJournal.open(); await wait(100); $('#journalTabBtnFiles').trigger('click'); await wait(50); await pick([F('A.pdf')]); T.ajax = []; click('.jf-a-go'); await wait(50); a = [isPriv(), adds().length, acts('list').length, no()].join('|');
    await wait(4500); b = [isPriv(), no()].join('|'); S.lat = 5; await add();
    ok('AX-slow-list', a === 'none|0|0|Nothing was sent yet: the notes of this report are still being read. Press Add in a moment.' && b === 'on|' && sentPriv() === 'A.pdf:1', a + ' / ' + b + ' / ' + sentPriv());
    // ...and what is said meanwhile of a file that stays out does not go with those words
    await first(); S.lat = function (q) { return q.action === 'list' ? 4000 : 5; }; window.PenumbraJournal.open(); await wait(100); $('#journalTabBtnFiles').trigger('click'); await wait(50); await pick([F('A.pdf')]); click('.jf-a-go'); await wait(50); a = no();
    await pick([F('B.pdf'), F('Setup.exe', 900, { type: 'application/x-msdownload' })]); b = no(); await wait(4500); S.lat = 5; ok('AX-slow-list-other-words-stay', /still being read/.test(a) && /Setup\.exe/.test(b) && !/being read/.test(b) && no() === b && form() === 'A.pdf,B.pdf', [a, b, no(), form()].join(' / '));
    // the rows' notes said since that a note can be private here: the box is there before anything goes
    await start('reader', 0, 0); JP.setReady(false); JP.setPref(true); await pick([F('A.pdf')]); a = isPriv(); JP.setReady(true); await add();
    ok('AX-private-known-late', a === 'none' && sentPriv() === 'A.pdf:1', a + ' ' + sentPriv());
    // the other way round: a box with the reader's wish in it is not taken away (the server refuses what it cannot keep private); an empty one is
    await start('reader', 0, 0); await pick([F('A.pdf')]); click('.jf-a-private'); JP.setReady(false); await pick([F('B.pdf')]); a = isPriv(); click('.jf-a-private'); await pick([F('C.pdf')]); b = isPriv(); JP.setReady(true); JP.setPref(false);
    ok('AX-ticked-box-stays', a === 'on' && b === 'none', a + ' ' + b);
    // the form drawn again while they go: a box that is made then says what they are sent with, not how the box was left since
    await start('reader', 0, 0); JP.setReady(false); await pick([F('A.pdf'), F('B.pdf')]); S.addLat = 600; click('.jf-a-go'); await wait(50); JP.setReady(true); JP.setPref(true); await pick([F('Z.pdf')]); a = isPriv(); w = who(); JP.setPref(false); await done();
    ok('AX-box-made-while-they-go', a === 'off shut' && w === '' && sentPriv() === 'A.pdf:-,B.pdf:-', a + ' ' + w + ' ' + sentPriv());
}
async function runSame() {   // "Use the same": only what the first file has, and what the others can have
    var less = T4.filter(function (t) { return t.name !== 'Protocol'; }), all = function (k) { return [typeOf(k), raw(k), raw(k, 'exp'), noteOf(k)].join('|'); }, v1, v2;
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); await type(0, 'Protocol'); await day(0, 'date', '12/1/2026'); await types(less); click('.jf-a-all'); await wait(20);
    ok('AX-same-type-off-the-list', typeOf(0) === 'Protocol' && [1, 2].every(function (k) { return typeOf(k) === '-' && dayOf(k) === '2026-12-01' && dayOf(k, 'exp') === ''; }) && err(0) === 'Its type is not on the list any more, so the others did not get it. Pick another type here, then press this again.', all(0) + ' / ' + all(1) + ' / ' + all(2) + ' / ' + err(0));
    await type(0, 'MOU'); click('.jf-a-all'); await wait(20);
    ok('AX-same-type-by-its-name', typeOf(0) === 'MOU' && typeOf(1) === 'MOU' && typeOf(2) === 'MOU' && err(0) === '', all(0) + ' / ' + all(1) + ' / ' + all(2) + ' / ' + err(0));
    // one of them has such a type of its own still: it can have the first one's as well
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf')]); await type(0, 'Consent'); await type(1, 'Protocol'); await types(less); await type(1, ''); await type(0, 'MOU'); var i0 = A(0).find('select')[0].selectedIndex, i1 = $(A(1).find('option')).filter('[data-name="MOU"]')[0].index; click('.jf-a-all'); await wait(20);
    ok('AX-same-type-elsewhere-in-its-list', typeOf(1) === 'MOU', typeOf(1) + ' (place ' + i0 + ' and ' + i1 + ')');
    // what was given before stays with them then, and still follows the next time
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf')]); await type(0, 'Consent'); click('.jf-a-all'); await wait(20); await type(0, 'Protocol'); await types(less); click('.jf-a-all'); await wait(20); v1 = typeOf(1); await type(0, 'MOU'); click('.jf-a-all'); await wait(20);
    ok('AX-off-type-leaves-what-was-given', v1 === 'Consent' && typeOf(1) === 'MOU', v1 + ' ' + typeOf(1));
    // what was given follows, also when the list is another since
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf')]); await type(0, 'Consent'); click('.jf-a-all'); await wait(20); v1 = typeOf(1);
    await types([{ name: 'Approval', group: '', months: null }].concat(T4)); await type(0, 'Protocol'); click('.jf-a-all'); await wait(20);
    ok('AX-given-type-follows', v1 === 'Consent' && typeOf(1) === 'Protocol', v1 + ' ' + typeOf(1));
    // a day typed in part: the reader is at it, and it is not wiped
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf'), F('C.pdf')]); await day(0, 'date', '12/1/2026'); await day(0, 'exp', '12/1/2027'); await half(1, 'date', '2/3'); await half(2, 'exp', '4/1');
    v1 = raw(1); v2 = raw(2, 'exp'); click('.jf-a-all'); await wait(20);
    ok('AX-same-leaves-a-half-day', v1 !== '' && raw(1) === v1 && dayOf(1, 'exp') === '2027-12-01' && v2 !== '' && raw(2, 'exp') === v2 && dayOf(2) === '2026-12-01' && /What 2 of them have of their own stays\./.test($('#jfAnnounce').text()), all(1) + ' / ' + all(2) + ' / ' + $('#jfAnnounce').text());
    // ...nor given on as none
    await start('editor', 0, 0, T4); await pick([F('A.pdf'), F('B.pdf')]); await note(0, 'words'); await half(0, 'date', '2/3'); click('.jf-a-all'); await wait(20);
    ok('AX-same-with-a-half-day-first', err(0) !== '' && here() === 'journal-doc-date@0' && noteOf(1) === '', err(0) + ' ' + here() + ' ' + noteOf(1));
}
function sight(sel) { var b = $('#journalFilesBody')[0].getBoundingClientRect(), e = $(sel)[0], r = e && e.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }
async function runWords() {   // what is said of files that stay out is in sight, wherever the reader is
    var b, i, fs = [], a, x, h;
    await start('reader', 40, 0); for (i = 0; i < 12; i++) fs.push(F('File ' + i + '.pdf')); await pick(fs); b = $('#journalFilesBody')[0]; b.scrollTop = A(9)[0].offsetTop; await wait(40); a = b.scrollTop; $('.jf-a-go')[0].focus({ preventScroll: true });
    await paste($('.jf-a-go')[0], [fs[3]]); ok('AX-words-in-sight', no() === '\u201cFile 3.pdf\u201d is in the form already.' && sight('.jf-a-no') && sight('.jf-a-go') && Math.abs(b.scrollTop - a) < 40, [no(), sight('.jf-a-no'), sight('.jf-a-go'), a, b.scrollTop].join(' / '));
    b.scrollTop = b.scrollHeight; await wait(40); x = sight('.jf-a-go'); await paste($('.jf-a-go')[0], [F('Setup.exe', 900, { type: 'application/x-msdownload' })]);
    ok('AX-words-of-a-form-out-of-sight', !x && /Setup\.exe/.test(no()) && sight('.jf-a-no'), x + ' ' + no() + ' ' + sight('.jf-a-no'));
    // many at once: some by name, the others as a number, and the foot leaves room for the files
    fs = []; for (i = 0; i < 30; i++) fs.push(F('Tool ' + i + '.exe', 900, { type: 'application/x-msdownload' })); await pick(fs); h = $('.jf-a-foot')[0].offsetHeight;
    ok('AX-many-refused-in-short', (no().match(/Tool \d+\.exe/g) || []).length === 3 && /27 more files cannot be added either\.\s*Accepted: PNG/.test(no()) && no().split('Accepted: ').length === 2 && h < b.clientHeight * 0.45 && parseInt($('.jf-add')[0].style.getPropertyValue('--jf-a-foot'), 10) === h, h + ' of ' + b.clientHeight + ' ' + $('.jf-add')[0].style.getPropertyValue('--jf-a-foot') + ' ' + no());
    A(6).find('.journal-doc-type, .jf-a-row')[0].focus(); await wait(20); a = document.activeElement.getBoundingClientRect().bottom <= $('.jf-a-foot')[0].getBoundingClientRect().top + 1; await pick([F('More.pdf')]); ok('AX-the-words-go-again', a && no() === '' && parseInt($('.jf-add')[0].style.getPropertyValue('--jf-a-foot'), 10) < h, a + ' ' + no());
}
async function runBig() {   // a file over 25 MB goes in pieces before its note
    var pieces = function (last) { S.fail = function (q) { return q.action === 'upload_start' ? { ok: { status: 'success', token: 'ab'.repeat(16), piece_bytes: 4 * 1048576, pieces: 8 } } : q.action === 'upload_piece' ? { ok: { status: 'success' } } : q.action === 'add' && q.attach_upload ? last : null; }; }, Big = function () { return big('Big.pdf', 30 * 1048576); }, a;
    // refused by the server for what it is: about that file, so the others go on
    await start('reader', 0, 0); await pick([Big(), F('B.pdf'), F('C.pdf')]); pieces({ status: 400, json: { status: 'error', code: 'upload', message: 'This file is not what its name says.' } }); await add();
    ok('AX-big-refused-others-go-on', acts('upload_piece').length === 8 && sentNames() === 'Big.pdf,B.pdf,C.pdf' && form() === 'Big.pdf' && err(0) === 'This file is not what its name says.' && line() === '2 files were added. \u201cBig.pdf\u201d was not added: the reason is under it.', [acts('upload_piece').length, sentNames(), form(), err(0), line()].join(' / '));
    // it did not get through: nor would the others
    await start('reader', 0, 0); await pick([Big(), F('B.pdf'), F('C.pdf')]); S.fail = function (q) { return q.action === 'upload_start' ? { ok: { status: 'success', token: 'ab'.repeat(16), piece_bytes: 4 * 1048576, pieces: 8 } } : q.action === 'upload_piece' ? { net: true } : null; }; await add();
    ok('AX-big-not-through-stops', acts('upload_piece').length === 4 && adds().length === 0 && form() === 'Big.pdf,B.pdf,C.pdf' && /^The file did not get through: the connection was lost/.test(err(0)) && / 2 files were not sent\.$/.test(line()), [acts('upload_piece').length, adds().length, form(), err(0), line()].join(' / '));
    await start('reader', 0, 0); await pick([Big(), F('B.pdf')]); S.fail = function (q) { return q.action === 'upload_start' ? { status: 400, json: { status: 'error', code: 'cap', message: 'This report has reached the maximum of 500 journal notes.' } } : null; }; await add();
    ok('AX-big-limit-stops', adds().length === 0 && /maximum of 500/.test(err(0)) && form() === 'Big.pdf,B.pdf', adds().length + ' ' + err(0) + ' ' + form());
    // the bar of a file whose sending began while the panel was closed: there, with its Cancel, when it is opened again
    await start('reader', 0, 0); await pick([F('A.pdf', 3 * 1048576), F('B.pdf', 3 * 1048576), F('C.pdf')]); S.addLat = 6000; click('.jf-a-go'); await wait(200); await closePanel(); await openPanel(); await until(function () { return adds().length === 2; }, 30000); await wait(500); await files(); await wait(300);
    UP(0.5); await wait(60); a = A(1).find('.pnb-upbar-text').text(); var bars = $('.pnb-upbar').length; click(A(1).find('.pnb-upbar-cancel')); await wait(60); await done();
    ok('AX-bar-of-one-begun-meanwhile', bars === 1 && a === 'Sending B.pdf: 1.5 MB of 3.0 MB (50%)' && sentNames() === 'A.pdf,B.pdf' && there('B.pdf') === 0 && form() === 'B.pdf,C.pdf' && /Sending \u201cB\.pdf\u201d was cancelled/.test(line()), [bars, a, sentNames(), form(), line()].join(' / '));
}
async function runEnd() {
    // refused, then left out while the others go: nothing at the end speaks of a reason that is gone
    await start('reader', 0, 0); await pick([F('Bad.pdf'), F('B.pdf'), F('C.pdf')]); only(/Bad/, NOT); S.addLat = function (q) { return /Bad/.test(q.file_name) ? 20 : 1200; }; click('.jf-a-go'); await until(function () { return err(0); }, 3000); click(A(0).find('.jf-a-x')); await wait(20); var f = form(); await done();
    ok('AX-refused-then-left-out', f === 'B.pdf,C.pdf' && line() === '2 files were added.' && kind() === 'success' && form() === 'none', [f, line(), kind(), form()].join(' / '));
    // the journal's button learns of files that were added, and only of those
    var was = Penumbra.refreshJournalBadge, n = 0; Penumbra.refreshJournalBadge = function () { n++; };
    await start('reader', 0, 0); n = 0; await pick([F('A.pdf'), F('B.pdf')]); await add(); var n1 = n; await pick([F('C.pdf')]); only(/C/, NOT); await add(); Penumbra.refreshJournalBadge = was;
    ok('AX-badge', n1 === 1 && n === 1, n1 + ' ' + n);
}
function paste(el, fs, text) { var d = new DataTransfer(), e; fs.forEach(function (f) { d.items.add(f); }); if (text) d.setData('text/plain', text); e = pasteEvent(d); el.dispatchEvent(e); return wait(60).then(function () { return e.defaultPrevented; }); }
function img(n) { return F(n || 'image.png', 900, { type: 'image/png' }); }
async function runPaste() {   // files copied in Windows, or a picture of the screen
    var a, b, t, x, d8 = /^pasted-\d{4}-\d\d-\d\d-\d{4}\.png$/;
    await start('reader', 0, 0); x = $('#jfAddBtn')[0]; x.focus(); t = await paste(x, [img()]);
    ok('AX-paste-on-the-tab', t && d8.test(form()) && here() === 'jf-a-row@0', t + ' ' + form() + ' ' + here());
    document.activeElement.blur(); t = await paste(document.body, [F('Contract.pdf'), img('Plan.png')]);
    ok('AX-paste-several-of-any-kind', t && form().split(',').slice(1).join() === 'Contract.pdf,Plan.png', t + ' ' + form());
    x = box(0); x.focus(); t = await paste(x, [F('In the row box.pdf')]); a = form().split(',').length; x = $('#jfFilter')[0]; if (x && x.offsetWidth) { x.focus(); await paste(x, [F('In the filter.pdf')]); }
    ok('AX-paste-in-a-box-of-the-tab', t && a === 4 && box(0).value === '', t + ' ' + form());
    await start('reader', 0, 0); await pick([F('A.pdf')]); await note(0, 'my words'); x = A(0).find('.jf-a-note')[0]; a = await paste(x, [img('One.png'), img('Two.png')]); x = A(0).find('.jf-a-note')[0]; x.focus(); b = await paste(x, [F('Contract.pdf')]);
    ok('AX-paste-in-a-note', a && b && form() === 'A.pdf,One.png,Two.png,Contract.pdf' && noteOf(0) === 'my words' && no() === '', no() + ' ' + a + ' ' + b + ' ' + form() + ' ' + noteOf(0));
    // text with a picture of itself (cells copied in Excel) is text; the names a Mac gives along with the files are none
    await start('reader', 0, 0); x = $('#jfAddBtn')[0]; x.focus(); t = await paste(x, [img()], 'IRB-7\t2024'); a = form(); await pick([F('A.pdf')]); await note(0, ''); x = A(0).find('.jf-a-note')[0]; await paste(x, [img()], 'IRB-7\t2024'); b = form() + '|' + /IRB-7/.test(noteOf(0));
    ok('AX-paste-text-is-text', !t && a === 'none' && b === 'A.pdf|true', t + ' ' + a + ' ' + b);
    await start('reader', 0, 0); x = $('#jfAddBtn')[0]; x.focus(); t = await paste(x, [F('One.pdf'), F('Two.pdf')], 'One.pdf\nTwo.pdf'); a = form(); await note(0, ''); await paste(A(0).find('.jf-a-note')[0], [F('Three.pdf')], 'Three.pdf');
    ok('AX-paste-with-their-names', t && a === 'One.pdf,Two.pdf' && form() === 'One.pdf,Two.pdf,Three.pdf' && noteOf(0) === '', t + ' ' + form() + ' ' + noteOf(0));
    await start('reader', 0, 0); x = $('#jfAddBtn')[0]; x.focus(); t = await paste(x, [F('Setup.exe', 900, { type: 'application/x-msdownload' })]); ok('AX-paste-refused-kind', t && form() === 'none' && /\u201cSetup\.exe\u201d is not a type a note can carry/.test(line()), t + ' ' + form() + ' ' + line());
    // while others go: in the form, for the next Add
    await start('reader', 0, 0); await pick([F('A.pdf')]); S.addLat = 500; click('.jf-a-go'); await wait(50); await paste($('.jf-a-go')[0], [F('B.pdf')]); a = state(1); await done();
    ok('AX-paste-while-others-go', a === '' && sentNames() === 'A.pdf' && form() === 'B.pdf', a + ' ' + sentNames() + ' ' + form());
    // in a New version form one file is that version
    var nv = function () { return item(1).find('.jf-nvform'); }, into = function (fs) { var el = nv().find('button, textarea, input').filter(':visible')[0]; el.focus(); return paste(el, fs); };
    await start('editor', 1, 0); item(1).find('.jf-nv-btn').trigger('click'); await wait(30); T.toasts = []; t = await into([F('Newer.pdf')]); a = [/Newer\.pdf/.test(nv().text()), T.toasts.length].join();
    ok('AX-paste-a-new-version', t && a === 'true,0' && form() === 'none', t + ' ' + a + ' ' + form());
    await into([F('Newest.pdf'), F('Other.pdf')]); a = nv().text(); ok('AX-paste-one-file-per-version', /Newest\.pdf/.test(a) && !/Newer|Other/.test(a) && T.toasts.join() === 'One file per version: the first one is in the form.' && form() === 'none', T.toasts.join(' / ') + ' ' + form() + ' ' + a.replace(/\s+/g, ' ').slice(0, 120));
    // elsewhere it is not the tab's: the Notes tab, a box of the page behind, the panel closed
    await start('reader', 0, 0); var out = $('<input id="elsewhere">').appendTo('body')[0]; $('#jfAddBtn')[0].focus(); t = await paste(out, [F('A.pdf')]);   // (the text cursor was left there: the browser gives the event that place)
    ok('AX-paste-with-the-cursor-behind', t && form() === 'A.pdf', t + ' ' + form());
    await start('reader', 0, 0); out.focus(); a = await paste(out, [F('A.pdf')]); $('#journalTabBtnNotes').trigger('click'); await wait(50); b = await paste(document.body, [F('A.pdf')]); await files(); var f1 = form(); await closePanel(); document.activeElement.blur(); t = await paste(document.body, [F('A.pdf')]); await openPanel(); await files(); $(out).remove();
    ok('AX-paste-elsewhere-is-not-ours', !a && !b && !t && f1 === 'none' && form() === 'none', [a, b, t, f1, form()].join());
}
runAll([runPrivate, runSame, runBig, runEnd, runWords, runPaste]);
