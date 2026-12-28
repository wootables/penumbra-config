// The Notes and Toggle History tabs drawn 200 at a time (2026-12-26, jmore), in the whole module with main.js's own helpers.
var N = '#journalNotesList', H = '#jHistResults', PAGE = 200;
S.lat = -1; S.unseen = null; S.names = { akim: 'Ana Kim', bsmith: 'Bo Smith' }; S.hist = null;
var _route = route;
route = function (q) {
    if (S.fail) { var f = S.fail(q); if (f) return f; }
    if (q.action === 'check_access') { var r = {}; q.users.split(',').forEach(function (u) { r[u] = S.names[u] ? { name: S.names[u] } : {}; }); return { ok: { status: 'success', results: r } }; }
    if (q.action === 'toggle_history_search') return { ok: clone(S.hist || { status: 'success', events: [], truncated: false, count: 0, summary: null, partial: false, mode: q.mode || 'all' }) };
    var a = _route(q);
    if (q.action === 'list' && a.ok && S.unseen) a.ok.unseen_ids = S.unseen.slice();
    return a;
};
function seq(n, f) { S.notes = []; for (var i = 0; i < n; i++) S.notes.push(mkNote($.extend({ ID: 100000 - i, NOTE_TEXT: 'note number ' + i, CREATED_BY: 'akim', AUTHOR_NAME: 'Ana Kim', CREATED_AT: '2026-12-01 10:00:00' }, f ? f(i) : {}))); }
function shut() { $('#journalLightbox .close-lightbox').trigger('click'); }
function open_() { shut(); window.PenumbraJournal.open(); }
function reload() { window.PenumbraJournal.reload(); }
function box(sel) { return $(sel)[0]; }
function ids() { return $(N).children('.journal-note').map(function () { return +this.getAttribute('data-note-id'); }).get(); }
function drawn() { return $(N).children('.journal-note').length; }
function more(sel) { var r = $(sel || N).children('.journal-more'); return r.length ? (r.length > 1 ? 'TWICE ' : '') + (r.is(':last-child') ? '' : 'NOT LAST ') + r.children().map(function () { return $(this).text(); }).get().join(' | ') : ''; }
function b1(sel) { return $((sel || N) + ' .journal-show-more').not('.journal-show-all')[0]; }
function ball(sel) { return $((sel || N) + ' .journal-show-all')[0]; }
function click(el) { if (el) HTMLElement.prototype.click.call(el); else log('JS ERROR nothing to click'); }
function said() { return $('#journalNotesAnnounce').text(); }
function hsaid() { return $('#jHistAnnounce').text(); }
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function upto(a, n) { return a.slice(0, n); }
function want(n, from) { var a = []; for (var i = from || 0; i < n; i++) a.push(100000 - i); return a; }
function q(v) { typeIn('#journalSearch', v); }
function lines() { return $('#jHistResults li').length; }
function twice(a) { return a.length !== new Set(a).size; }

var SEC = {}, i, n0;   // each on its own notes: run alone with ONLY (mutants.py)
SEC.A = async function () {   // ---- how many are drawn
    seq(1450); open_();
    ok('A-first', drawn() === PAGE && eq(ids(), want(PAGE)), drawn());
    ok('A-line', more() === 'Show 200 more | Show all 1,450 | 200 of 1,450 shown', more());
    var top = ids()[0];
    click(b1());
    ok('A-more', drawn() === 400 && eq(ids(), want(400)) && more() === 'Show 200 more | Show all 1,450 | 400 of 1,450 shown', drawn() + ' ' + more());
    ok('A-more-said', said() === '400 of 1,450 notes shown.', said());
    seq(PAGE); open_(); ok('A-exact', drawn() === PAGE && more() === '', drawn() + ' ' + more());
    seq(PAGE + 1); open_(); ok('A-one-left', drawn() === PAGE && more() === 'Show 1 more | 200 of 201 shown', more());
    click(b1()); ok('A-last', drawn() === 201 && more() === '' && said() === 'All 201 notes are shown.', more() + ' / ' + said());
    seq(400); open_(); ok('A-no-all', more() === 'Show 200 more | 200 of 400 shown', more());   // the same thing twice is one button
    seq(3); open_(); ok('A-few', drawn() === 3 && more() === '', more());
    // a page ends with a whole thread: its replies are never behind the line
    seq(260); for (var i = 0; i < 6; i++) S.notes.unshift(mkNote({ ID: 200000 + i, PARENT_ID: String(100000 - 199), NOTE_TEXT: 'reply ' + i, CREATED_BY: 'me', CREATED_AT: '2026-12-02 10:0' + i + ':00' }));
    open_();
    ok('A-whole-thread', drawn() === 206 && eq(ids().slice(-7), [100000 - 199, 200000, 200001, 200002, 200003, 200004, 200005]) && /206 of 266 shown/.test(more()), more() + ' ' + ids().slice(-7));
};
SEC.B = async function () {   // ---- Show all: in steps, the reader goes on meanwhile
    seq(1450); open_();
    var steps = [], n0; click(ball());
    ok('B-now', drawn() === 400 && more() === 'Showing all: 400 of 1,450…', more());
    ok('B-said', said() === 'Showing all 1,450 notes…', said());
    ok('B-no-button', !$(N + ' .journal-more button').length);
    for (i = 0; i < 40 && drawn() < 1450; i++) { n0 = drawn(); await wait(10); if (drawn() !== n0) steps.push(drawn() - n0); }
    ok('B-steps', steps.length === 6 && Math.max.apply(null, steps) <= PAGE, steps);
    ok('B-all', drawn() === 1450 && eq(ids(), want(1450)) && more() === '' && said() === 'All 1,450 notes are shown.', drawn() + ' ' + more() + ' ' + said());
    // a filter typed while it runs: that is what the list shows, and nothing is put under it
    open_(); click(ball()); await wait(25); q('number 77'); n0 = ids().join();
    await wait(400);
    ok('B-filter-ends', ids().join() === n0 && ids().length === 11 && more() === '', ids().length + ' ' + more());
    open_(); click(ball()); await wait(25); q('number 1'); await wait(400);
    ok('B-filter-many', drawn() === PAGE && more() === 'Show 200 more | Show all 561 | 200 of 561 shown' && !/^All/.test(said()), drawn() + ' ' + more() + ' ' + said());
    q(''); ok('B-filter-cleared', drawn() === PAGE && /^Show 200 more/.test(more()), more()); await wait(200); ok('B-filter-still', drawn() === PAGE, drawn());
    // closed half way, and opened again
    open_(); click(ball()); await wait(25); shut(); n0 = drawn(); await wait(300);
    ok('B-closed', n0 < 1450 && drawn() === n0, n0 + ' ' + drawn());
    window.PenumbraJournal.open(); ok('B-reopened', drawn() === PAGE && more() === 'Show 200 more | Show all 1,450 | 200 of 1,450 shown', more()); await wait(200); ok('B-reopened-still', drawn() === PAGE, drawn());
    // opened again at once, while its list is on its way: nothing is said of a list that is not there
    open_(); click(ball()); await wait(25); S.lat = 200; window.PenumbraJournal.open(); await wait(100); ok('B-reopened-silent', said() === 'Showing all 1,450 notes…' && /Loading/.test($(N).text()), said()); await wait(300); S.lat = -1; ok('B-reopened-then', drawn() === PAGE, drawn());
    // the list read again half way (a post): it goes on, each note once
    open_(); click(ball()); await wait(25); S.notes.unshift(mkNote({ ID: 300000, NOTE_TEXT: 'mine', CREATED_AT: '2026-12-26 10:00:00' })); reload();
    ok('B-read-going', /^Showing all: /.test(more()), more());
    await until(function () { return drawn() >= 1451; });
    ok('B-read-half-way', drawn() === 1451 && !twice(ids()) && ids()[0] === 300000 && more() === '' && said() === 'All 1,451 notes are shown.', drawn() + ' ' + more() + ' ' + said());
};
SEC.C = async function () {   // ---- the list read again: what is as it was stays the very card it was
    seq(1451); open_(); click(ball()); await until(function () { return more() === ''; });
    var el = $(N).children('.journal-note').get(), rep = $(el[900]).find('.journal-note-reply-btn')[0]; rep.focus();
    S.notes.unshift(mkNote({ ID: 300001, NOTE_TEXT: 'mine too', CREATED_AT: '2026-12-26 10:01:00' })); reload();
    var el2 = $(N).children('.journal-note').get();
    ok('C-same-cards', el2.length === 1452 && el2[0].getAttribute('data-note-id') === '300001' && el.every(function (e, i) { return e === el2[i + 1]; }), el2.length);
    ok('C-focus', document.activeElement === rep, focusOn());
    ok('C-all-stay', more() === '', more());
    S.notes[5].NOTE_TEXT = 'changed'; S.notes.splice(8, 1); var was8 = el2[8]; reload();
    var el3 = $(N).children('.journal-note').get();
    ok('C-changed', el3.length === 1451 && $(el3[5]).find('.journal-note-body').text() === 'changed' && el3[5] !== el2[5] && !was8.isConnected && el3[4] === el2[4] && el3[8] === el2[9] && el3[1450] === el2[1451], el3.length);
    seq(1450); open_(); click(b1()); S.notes.unshift(mkNote({ ID: 300002, NOTE_TEXT: 'x', CREATED_AT: '2026-12-26 10:02:00' })); reload();
    ok('C-drawn-stays', drawn() === 401 && ids()[400] === 100000 - 399 && /401 of 1,451 shown/.test(more()), drawn() + ' ' + more());
    b1().focus(); reload(); ok('C-line-kept', document.activeElement === b1() && more() === 'Show 200 more | Show all 1,451 | 401 of 1,451 shown', focusOn() + ' ' + more());
    b1().focus(); S.notes.unshift(mkNote({ ID: 300003, NOTE_TEXT: 'y', CREATED_AT: '2026-12-26 10:03:00' })); reload();   // the count in it is another
    ok('C-line-focus', document.activeElement === b1() && /402 of 1,452 shown/.test(more()), focusOn() + ' ' + more());
    // Make private goes, and the list says what it said before: its button works again
    seq(3, function () { return { CREATED_BY: 'me' }; }); window.Penumbra.journalPrivate.setReady(true); open_();
    click($('.journal-note-priv-btn')[1]);
    ok('C-button-on', $('.journal-note-priv-btn').length === 3 && !$('.journal-note-priv-btn:disabled').length && sent('set_private') === 1, $('.journal-note-priv-btn:disabled').length);
    // to nothing and back
    S.notes = []; reload(); ok('C-none', /^No notes yet/.test($(N).text()) && $('#journalSearchBar').css('display') === 'none' && more() === '', $(N).text());
    seq(2); reload(); ok('C-first-ones', drawn() === 2 && !$(N + ' .journal-empty').length, drawn());
};
SEC.D = async function () {   // ---- the filter reads every note, drawn or not
    seq(1450, function (i) { return i === 1449 ? { NOTE_TEXT: 'the needle is here' } : i % 2 ? { NOTE_TEXT: 'odd one' } : {}; }); open_();
    q('needle'); ok('D-behind', eq(ids(), [100000 - 1449]) && more() === '', ids().length);
    await wait(600); ok('D-said', said() === '1 of 1,450 notes shown', said());
    q(''); ok('D-cleared', drawn() === PAGE && box(N).scrollTop === 0 && /200 of 1,450/.test(more()), more());
    await wait(600); ok('D-cleared-said', said() === 'Filter cleared, 1,450 notes', said());
    click(b1()); box(N).scrollTop = 9999; q('odd');
    ok('D-many', drawn() === PAGE && more() === 'Show 200 more | Show all 724 | 200 of 724 shown' && ids().every(function (x) { return (100000 - x) % 2 === 1; }) && box(N).scrollTop === 0, more() + ' ' + box(N).scrollTop);
    await wait(600); ok('D-many-said', said() === '724 of 1,450 notes found, the first 200 shown', said());
    click(b1()); ok('D-more', drawn() === 400 && ids().every(function (x) { return (100000 - x) % 2 === 1; }) && said() === '400 of 724 notes shown.', drawn() + said());
    q('od'); ok('D-over', drawn() === PAGE, drawn());   // another filter starts over
    q('zzz <b>'); ok('D-none', drawn() === 0 && $(N + ' .journal-note-nomatch').text() === 'No notes match “zzz <b>”.' && more() === '', $(N).text());
    await wait(600); ok('D-none-said', said() === 'No notes match', said());
    // a post while a filter is on: the list keeps to the filter
    S.notes.unshift(mkNote({ ID: 300004, NOTE_TEXT: 'no such word', CREATED_AT: '2026-12-26 10:00:00' })); reload(); ok('D-kept', drawn() === 0 && $(N + ' .journal-note-nomatch').length === 1, drawn());
    // by the name of somebody mentioned, on a card never drawn, and by their user ID; asked once
    window.Penumbra.journalNameCache = {}; T.ajax = [];
    seq(500, function (i) { return i === 450 ? { NOTE_TEXT: 'ask @bsmith about it' } : i === 460 ? { NOTE_TEXT: 'line one\nline two' } : {}; }); open_();
    q('bo smith'); ok('D-name', eq(ids(), [100000 - 450]) && sent('check_access') === 1, ids() + ' asked ' + sent('check_access'));
    ok('D-name-shown', $(N + ' .journal-note-body').text() === 'ask Bo Smith about it', $(N + ' .journal-note-body').text());
    q('@bsmith'); ok('D-uid', eq(ids(), [100000 - 450]), ids());
    q('bo'); q('b'); ok('D-asked-once', sent('check_access') === 1, sent('check_access'));
    q('one line two'); ok('D-two-lines', eq(ids(), [100000 - 460]), ids());
    window.Penumbra.journalNameCache = {}; open_(); while (b1()) click(b1()); ok('D-more-name', $('.journal-note[data-note-id="99550"] .journal-note-body').text() === 'ask Bo Smith about it', $('.journal-note[data-note-id="99550"] .journal-note-body').text());
    window.Penumbra.journalNameCache = {}; T.ajax = []; S.fail = function (r) { return r.action === 'check_access' ? { status: 500, json: {} } : null; }; open_(); q('x'); q('xy'); q('xyz'); ok('D-ask-fails', sent('check_access') === 1, sent('check_access')); S.fail = null;
    // the answer comes late: the filter goes by what was typed meanwhile
    window.Penumbra.journalNameCache = {}; S.lat = function (r) { return r.action === 'check_access' ? 300 : -1; }; open_(); q('bo smith'); ok('D-late-before', drawn() === 0);
    await wait(400); ok('D-late', eq(ids(), [100000 - 450]) && !$(N + ' .journal-note-nomatch').length, ids()); S.lat = -1;
    // typed before the list is there: nothing of the last opening, then what matches
    seq(300); open_(); S.lat = 200; seq(300, function (i) { return { NOTE_TEXT: 'second ' + i }; }); open_(); q('second 299');
    ok('D-loading', drawn() === 0 && /Loading/.test($(N).text()), $(N).text().slice(0, 60));
    await wait(300); ok('D-loaded', eq(ids(), [100000 - 299]), ids().length); S.lat = -1;
    // what is found is what the cards say: every one drawn, read off the page as the filter used to
    var W = ['Cleared', 'pending', 'R&D', '<b>x</b>', '"quoted"', '@akim', '@nobody9', 'ÄRZTE', 'https://x.org/a?b=1', "O'Neil"], RS = 7; var R = function (n) { RS = (RS * 1103515245 + 12345) & 0x7fffffff; return (RS >> 8) % n; };
    var roots = []; window.Penumbra.journalNameCache = {};
    seq(420, function (i) {
        var o = { NOTE_TEXT: W[R(10)] + ' ' + W[R(10)] + ' ' + i % 13, CREATED_BY: ['akim', 'me', 'd.lee'][R(3)], AUTHOR_NAME: ['Ana Kim', 'Me Myself', ''][R(3)], SCOPE: ['report', 'row', 'pivot', 'chart'][R(4)], IS_PRIVATE: R(6) ? '0' : '1' };
        if (o.SCOPE === 'row') { o.ROW_KEY = 'K' + R(9); if (R(2)) o.ROW_SNAPSHOT = JSON.stringify({ ID: R(50), Name: 'Person & ' + R(9) }); if (!R(4)) o.FILED_UNDER = ['OLD', 'KEY2']; }
        if (o.SCOPE === 'pivot') o.ROW_KEY = JSON.stringify([['DEPT', 'Math'], ['PI', 'Ada ' + R(9)]]);
        if (o.SCOPE === 'chart') { o.ROW_KEY = 'c1'; o.ROW_SNAPSHOT = JSON.stringify({ Chart: 'Awards by dept ' + R(4) }); }
        if (!R(6)) { o.ATTACH_NAME = 'scan ' + R(9) + '.pdf'; o.ATTACH_SIZE = '1000'; }
        return o;
    });
    for (i = 0; i < 420; i++) { if (i % 4 === 0 && i < 300) S.notes[i].PARENT_ID = i % 24 ? String(100000 - 419 + (i % 100)) : '55'; }
    S.notes.forEach(function (n) { var p = S.notes.filter(function (x) { return x.ID === n.PARENT_ID; })[0]; if (p && p.PARENT_ID) p.PARENT_ID = null; });
    open_(); click(b1()); await until(function () { return more() === '' || b1(); }); if (b1()) click(b1());
    ok('D-model-all', drawn() === 420 && !twice(ids()), drawn());
    var cards = $(N).children('.journal-note').get().map(function (c) { return { id: +c.getAttribute('data-note-id'), reply: c.classList.contains('journal-note-reply'), t: ['.journal-note-author', '.journal-note-uid', '.journal-note-body', '.journal-note-rowref', '.journal-attach-name'].map(function (s) { var e = c.querySelector(s); return e ? e.textContent : ''; }).join(' ').toLowerCase() }; });
    var bad = [], hits = 0;
    ['cleared', 'ana', 'ana kim', 'r&d', '<b>', 'ärzte', 'x.org', "o'n", 'person & 3', 'id: 4', 'filed under old', 'key2', 'dept', 'ada 3', 'chart:', 'awards by dept 2', 'scan 7', '.pdf', 'private note', 'd.lee', 'quoted" 1', '@nobody9', ' 12', 'k5', 'me myself'].forEach(function (v) {
        var th = [], cur = null, exp = []; cards.forEach(function (c) { if (c.reply && cur) cur.push(c); else th.push(cur = [c]); });
        th.forEach(function (t) { if (t.some(function (c) { return c.t.indexOf(v.trim()) >= 0; })) t.forEach(function (c) { exp.push(c.id); }); });
        q(v); while (b1()) click(b1());
        hits += exp.length; if (!exp.length || !eq(ids(), exp)) bad.push(v + ' ' + ids().length + ' for ' + exp.length);
    });
    ok('D-model', !bad.length && hits > 1500, bad.join('; ') + ' hits ' + hits); q('');
};
SEC.E = async function () {   // ---- new to the reader: these threads first, marked
    function tags() { return $(N + ' .journal-note-new').closest('.journal-note').map(function () { return +this.getAttribute('data-note-id'); }).get(); }
    seq(600); S.notes.splice(3, 0, mkNote({ ID: 200001, PARENT_ID: String(100000 - 500), NOTE_TEXT: 'late reply', CREATED_BY: 'bsmith', AUTHOR_NAME: 'Bo Smith', CREATED_AT: '2026-12-25 10:00:00' }));
    S.notes.splice(9, 0, mkNote({ ID: 200000, PARENT_ID: String(100000 - 500), NOTE_TEXT: 'a day before', CREATED_BY: 'bsmith', AUTHOR_NAME: 'Bo Smith', CREATED_AT: '2026-12-24 10:00:00' }));
    S.unseen = [200001]; open_();
    var E1 = [100000, 99999, 99998, 99500, 200000, 200001, 99997];
    ok('E-reply', eq(ids().slice(0, 7), E1) && eq(tags(), [200001]), ids().slice(0, 7) + ' new ' + tags());   // where its newest new note stands
    S.unseen = [200001, 200000, 99998, 99300]; open_();
    ok('E-order', eq(ids().slice(0, 7), E1) && eq(tags(), [99998, 200000, 200001]), ids().slice(0, 7) + ' new ' + tags());   // a new first note stays where it is
    S.unseen = []; reload(); ok('E-kept', eq(tags(), [99998, 200000, 200001]) && eq(ids().slice(0, 7), E1), tags());   // read by now, for the server: marked for as long as the panel is open
    S.notes.unshift(mkNote({ ID: 200002, PARENT_ID: String(100000 - 100), NOTE_TEXT: 'just now', CREATED_BY: 'bsmith', AUTHOR_NAME: 'Bo Smith', CREATED_AT: '2026-12-26 10:00:00' })); S.unseen = [200002]; n0 = ids(); reload();
    ok('E-meanwhile', eq(ids().filter(function (x) { return x !== 200002; }), n0) && ids().indexOf(200002) === ids().indexOf(99900) + 1 && eq(tags(), [99998, 200000, 200001, 200002]), tags());   // does not leave from under the reader's hands
    S.unseen = []; open_(); ok('E-next-time', !tags().length && ids()[3] === 99997, tags() + ' ' + ids().slice(0, 5));
    S.unseen = null; open_(); ok('E-not-said', !tags().length && drawn() >= PAGE, drawn());   // an answer without them
    S.unseen = [200001]; open_(); q('late'); ok('E-filter', eq(ids(), [99500, 200000, 200001]) && eq(tags(), [200001]), ids());
    ok('E-mark', $(N + ' .journal-note-new').text() === 'New' && $(N + ' .journal-note-new').prev().hasClass('journal-note-uid'), $(N + ' .journal-note-new').parent().text());
    S.unseen = null;
};
SEC.F = async function () {   // ---- from a file to its note
    seq(900, function (i) { return i === 700 || i === 5 || i === 650 ? { ATTACH_NAME: 'f' + i + '.pdf', ATTACH_SIZE: '1000', ATTACH_FILE_ID: String(i) } : {}; });
    S.notes.splice(2, 0, mkNote({ ID: 200003, PARENT_ID: String(100000 - 650), NOTE_TEXT: 'r', CREATED_AT: '2026-12-20 10:00:00' }));
    open_(); $('#journalTabBtnFiles').trigger('click'); await wait(80);
    var show = function (id) { $('#journalTabBtnFiles').trigger('click'); var b = $('#jfLiveList .jf-file[data-note-id="' + id + '"] .jf-show-note')[0]; click(b); };
    show(99995); ok('F-drawn', ids()[0] === 100000 && $(N + ' .jf-flash').attr('data-note-id') === '99995', ids()[0]);
    show(99300); ok('F-behind', ids()[0] === 99300 && $(N + ' .jf-flash').attr('data-note-id') === '99300' && drawn() === PAGE && !twice(ids()) && $('#journalTabBtnNotes').hasClass('is-active'), ids().slice(0, 3) + ' ' + drawn());
    ok('F-focus', $(document.activeElement).hasClass('journal-attach-chip') && $(document.activeElement).closest('.journal-note').attr('data-note-id') === '99300', focusOn());
    q('number 1'); show(99350); ok('F-filtered', ids()[0] === 99350 && ids()[1] === 200003 && $('#journalSearch').val() === '' && /^Show 200 more/.test(more()), ids().slice(0, 3) + ' "' + $('#journalSearch').val() + '"');
    q('note number'); show(99300); ok('F-filter-behind', $('#journalSearch').val() === 'note number' && ids()[0] === 99300 && $(N + ' .jf-flash').attr('data-note-id') === '99300', ids().slice(0, 3) + ' "' + $('#journalSearch').val() + '"');
    q('number 5'); show(99995); ok('F-filter-shows-it', $('#journalSearch').val() === 'number 5' && $(N + ' .jf-flash').attr('data-note-id') === '99995', $('#journalSearch').val());
    open_(); ok('F-next-time', ids()[0] === 100000, ids()[0]);
};
SEC.G = async function () {   // ---- the keyboard
    seq(700); open_(); await wait(200);   // the window puts the focus in its note box 150 ms after it opens
    b1().focus(); click(b1()); ok('G-first-new', document.activeElement === $(N).children('.journal-note')[200], focusOn());
    ball().focus(); click(ball()); ok('G-all', document.activeElement === $(N).children('.journal-note')[400], focusOn()); await until(function () { return more() === ''; }); ok('G-all-stays', document.activeElement === $(N).children('.journal-note')[400], focusOn());
    open_(); await wait(200); $('#journalSearch')[0].focus(); click(b1()); ok('G-elsewhere', document.activeElement === $('#journalSearch')[0], focusOn());   // pressed without the focus (Safari, a reader's own shortcut): it is not taken
    seq(200); S.notes.push(mkNote({ ID: 50, NOTE_TEXT: 'the last', CREATED_AT: '2026-01-01 10:00:00' })); open_(); await wait(200); b1().focus(); S.notes.pop(); reload(); ok('G-line-gone', $(document.activeElement).attr('data-note-id') === '99801', focusOn());
};
SEC.H = async function () {   // ---- Toggle History
    window._penumbraJournalToggles = [{ key: 'done', label: 'Done' }];
    function hist(n, o) { var ev = []; for (var i = 0; i < n; i++) ev.push({ by: i % 3 ? 'akim' : 'me', at: '2026-12-18 10:00:00', state: i % 2, toggle: 'done', parts: ['R' + i], keyCols: ['ID'], bulk: false, now: null }); S.hist = $.extend({ status: 'success', events: ev, truncated: n >= 1500, count: n, summary: null, partial: false, mode: 'all' }, o || {}); }
    function rows() { return $('#jHistResults .jhist-rowid-btn').map(function () { return this.getAttribute('data-row-key'); }).get(); }
    function rwant(n) { var a = []; for (var i = 0; i < n; i++) a.push('R' + i); return a; }
    seq(3); hist(1500); open_(); click($('#journalTabBtnHistory')[0]);
    ok('H-first', eq(rows(), rwant(200)) && more(H) === 'Show 200 more | Show all 1,500 | 200 of 1,500 shown', rows().length + ' ' + more(H));
    ok('H-said', hsaid() === '1,500 changes listed, the first 200 shown.', hsaid());
    ok('H-most', $('.jhist-trunc').text() === 'The list has the most recent 1,500 changes: narrow the date range or user to see older ones.', $('.jhist-trunc').text());
    b1(H).focus(); click(b1(H)); ok('H-more', eq(rows(), rwant(400)) && hsaid() === '400 of 1,500 changes shown.' && document.activeElement === $('#jHistResults li')[200], rows().length + ' ' + hsaid() + ' ' + focusOn());
    T.saves = []; click($('#jHistExport')[0]); ok('H-export', T.saves.length === 1 && (await _lastBlob.text()).trim().split('\n').length >= 1501, T.saves.length + ' ' + (await _lastBlob.text()).trim().split('\n').length);
    click(ball(H)); ok('H-all-now', lines() === 600 && more(H) === 'Showing all: 600 of 1,500…', more(H)); await until(function () { return more(H) === ''; });
    ok('H-all', eq(rows(), rwant(1500)) && hsaid() === 'All 1,500 changes are shown.' && $('#jHistResults > ul').length === 1, rows().length + ' ' + hsaid());
    // other filters while it runs: the new list, and nothing of the old one under it
    click($('#jHistClear')[0]); click(ball(H)); await wait(25); hist(5); $('#jHistState').val('1').trigger('change'); await wait(300);
    ok('H-other', eq(rows(), rwant(5)) && more(H) === '' && hsaid() === '5 changes listed.', rows().length + ' ' + more(H) + ' ' + hsaid());
    hist(1500); $('#jHistState').val('').trigger('change'); await wait(300); click(ball(H)); await wait(25); S.lat = 900; hist(4); $('#jHistState').val('1').trigger('change'); await wait(500);
    ok('H-not-said-yet', hsaid() === 'Showing all 1,500 changes…' && /Loading/.test($(H).text()), hsaid() + ' / ' + $(H).text().slice(0, 40)); await wait(900); ok('H-then', eq(rows(), rwant(4)) && hsaid() === '4 changes listed.', hsaid()); S.lat = -1;
    hist(1); $('#jHistState').val('').trigger('change'); await wait(300); ok('H-one', hsaid() === '1 change listed.', hsaid());
    hist(300, { mode: 'latest' }); $('#jHistMode').val('latest').trigger('change'); await wait(300);
    ok('H-latest', hsaid() === '300 rows listed, the first 200 shown.' && more(H) === 'Show 100 more | 200 of 300 shown', hsaid() + ' ' + more(H));
    click(b1(H)); ok('H-latest-all', hsaid() === 'All 300 rows are shown.' && more(H) === '', hsaid());
    hist(0); $('#jHistMode').val('').trigger('change'); await wait(300); ok('H-none', !more(H) && /No toggle changes/.test($(H).text()), $(H).text());
    hist(1500); open_(); click($('#journalTabBtnHistory')[0]); click(ball(H)); await wait(25); window.PenumbraJournal.open(); await wait(100); ok('H-reopened-silent', hsaid() === 'Showing all 1,500 changes…', hsaid());
    hist(500); open_(); click($('#journalTabBtnHistory')[0]); click(b1(H)); open_(); click($('#journalTabBtnHistory')[0]); ok('H-reopened', lines() === 200, lines());
};
SEC.I = async function () {   // ---- the rest
    S.fail = function (r) { return r.action === 'list' ? { ok: { status: 'success', installed: false, data: [] } } : null; }; open_();
    ok('I-not-installed', !drawn() && !more() && $('#journalSearchBar').css('display') === 'none', $(N).text().slice(0, 80)); S.fail = null;
    // the list cannot be read again: what is drawn stays, and More goes on
    seq(500); open_(); S.fail = function (r) { return r.action === 'list' ? { status: 500, json: {} } : null; }; reload(); ok('I-read-failed', drawn() === PAGE && !!b1(), drawn()); click(b1()); ok('I-goes-on', drawn() === 400, drawn()); S.fail = null;
    // a thread with one private note is private as a whole, whichever cards are drawn
    seq(300); S.notes.unshift(mkNote({ ID: 200009, PARENT_ID: String(100000 - 250), IS_PRIVATE: '1', CREATED_BY: 'bsmith', AUTHOR_NAME: 'Bo Smith', CREATED_AT: '2026-12-20 10:00:00', MENTIONS: 'cjones' }));
    S.notes.unshift(mkNote({ ID: 200010, PARENT_ID: String(100000 - 250), CREATED_AT: '2026-12-21 10:00:00' }));
    open_(); q('private note'); ok('I-private', eq(ids(), [99750, 200009, 200010]) && $(N + ' .journal-note.is-private').length === 3 && $(N + ' .journal-note-aud').text() === 'Private: you, Bo Smith, Ana Kim, @cjones', ids() + ' ' + $(N + ' .journal-note-aud').text());
    // the report is saved as a copy while Show all runs: the copy's notes from the top, and nothing more of the list before
    seq(1450); S.unseen = [99999]; open_(); click(b1()); click(ball()); await wait(25);
    S.unseen = null; S.lat = 200; seq(450, function (i) { return { ID: 50000 - i }; }); Penumbra.journalReportId = 'rptCOPY'; window.PenumbraJournal.reset();
    var mid = drawn(); await wait(100); ok('I-copy-wait', mid === 0 && drawn() === 0 && !more(), mid + ' ' + drawn() + ' ' + more());
    await until(function () { return drawn() > 0; }); await wait(200);
    ok('I-copy', drawn() === PAGE && ids()[0] === 50000 && more() === 'Show 200 more | Show all 450 | 200 of 450 shown' && !$(N + ' .journal-note-new').length, drawn() + ' ' + ids()[0] + ' ' + more());
    S.lat = -1; Penumbra.journalReportId = 'rpt1';
    // why a delete would be refused reads the whole list: this is not the row's note any more, so its text cannot be cleared instead
    user('reader'); window._penumbraJournalNotesMode = 'shared';
    seq(300, function (i) { return i === 10 ? { SCOPE: 'row', ROW_KEY: 'K1', CREATED_AT: '2026-12-02 10:00:00' } : i === 280 || i === 281 ? { SCOPE: 'row', ROW_KEY: i === 280 ? 'K1' : 'K2', CREATED_BY: 'me' } : {}; });
    [280, 281].forEach(function (i) { S.notes.unshift(mkNote({ ID: 200020 + i, PARENT_ID: String(100000 - i), CREATED_BY: 'bsmith', CREATED_AT: '2026-12-03 10:00:00' })); });
    open_(); while (b1()) click(b1()); var x1 = $('.journal-note[data-note-id="99720"] .journal-note-delete'), x2 = $('.journal-note[data-note-id="99719"] .journal-note-delete');
    ok('I-bar', x1.attr('aria-disabled') === 'true' && /only the report's owner or editors can delete it\.$/.test(x1.attr('title')) && /You can clear its text instead: the files stay\.$/.test(x2.attr('title')), x1.attr('title') + ' / ' + x2.attr('title'));
    window._penumbraJournalNotesMode = ''; user('editor');
};
SEC.K = async function () {   // ---- (2026-12-27) a file on its way down, with its Cancel (ftidy, main.js), as the list is read or drawn anew
    var held = [], chip = function (id) { return $(N + ' .journal-note[data-note-id="' + id + '"] .journal-attach-chip').first(); }, stop = function (id) { return chip(id).next('.journal-attach-stop')[0]; };
    var is = function (id) { return !chip(id).length ? 'not drawn' : (chip(id).attr('aria-busy') === 'true' ? 'on its way' : 'at rest') + (stop(id) ? ', Cancel' : ''); };
    seq(450, function (i) { return i === 3 || i === 300 ? { HAS_ATTACHMENT: '1', ATTACH_NAME: 'doc ' + i + '.pdf', ATTACH_TYPE: 'application/pdf', ATTACH_SIZE: '5000' } : {}; }); open_(); T.saves = []; T.toasts = [];   // (the sections before saved a CSV)
    S.fetch = function (url, body, o) { return /action=attachment/.test(url) ? new Promise(function (res, rej) { held.push(o.signal); o.signal.addEventListener('abort', function () { rej(new DOMException('aborted', 'AbortError')); }); }) : null; };
    click(chip(99997)[0]); await until(function () { return stop(99997); }); var c = stop(99997), s1 = is(99997); if (c) c.focus();
    S.notes.unshift(mkNote({ ID: 300000, NOTE_TEXT: 'mine', CREATED_AT: '2026-12-26 10:00:00' })); reload();
    ok('K-get-read-again', s1 === 'on its way, Cancel' && ids()[0] === 300000 && stop(99997) === c && document.activeElement === c && is(99997) === s1, s1 + ' / ' + is(99997) + ' ' + focusOn());
    // its card put away by the filter and made anew: it says so again, and can be cancelled there
    q('note number 77'); var s2 = is(99997); q(''); await wait(400); var c2 = stop(99997);
    ok('K-get-drawn-anew', s2 === 'not drawn' && is(99997) === 'on its way, Cancel' && c2 !== c && $('.journal-attach-stop').length === 1 && held.length === 1, s2 + ' ' + is(99997) + ' ' + held.length);
    if (c2) { c2.focus(); click(c2); } await wait(30);
    ok('K-get-cancelled', held.length === 1 && held[0].aborted && is(99997) === 'at rest' && document.activeElement === chip(99997)[0] && !T.toasts.length && !T.saves.length, is(99997) + ' ' + focusOn() + ' ' + T.toasts.join());
    // begun on a card further down: closed and opened again it is behind the line, and says so as soon as it is drawn
    click(b1()); click(chip(99700)[0]); await until(function () { return stop(99700); }); var s3 = is(99700);
    open_(); var s4 = is(99700); click(b1()); await wait(400);
    ok('K-get-behind', s3 === 'on its way, Cancel' && s4 === 'not drawn' && is(99700) === s3 && held.length === 2, s3 + ' / ' + s4 + ' / ' + is(99700) + ' ' + held.length);
    if (stop(99700)) click(stop(99700)); await wait(30); ok('K-get-behind-cancelled', held.length === 2 && held[1].aborted && is(99700) === 'at rest' && !$('.journal-attach-stop').length, is(99700)); S.fetch = null;
};
(async function () {
  try {
    user('editor');
    var run = window.ONLY ? ONLY.split('') : Object.keys(SEC);
    for (var k = 0; k < run.length; k++) { S.lat = -1; S.fail = null; S.unseen = null; T.ajax = []; await SEC[run[k]](); }
  } catch (e) { log('JS ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); NF++; }
  log(RES.join('\n')); log('TOTAL pass=' + NP + ' fail=' + NF); document.title = 'DONE';
})();
