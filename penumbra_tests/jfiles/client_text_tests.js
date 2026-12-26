// jftext: the Files tab's search inside files (lifted whole from the staged penumbra_journal.js, with the rest of the
// Files tab), driven through its own filter box against a fake $.ajax: what is asked (POST, JSON, the file IDs listed),
// what an answer draws (the files found inside, a line of their text with the words marked, what was not searched and
// why), what is said, and the answers dropped (an older search, one asked before files were read).
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var T = { me: 'me', admin: false, loads: 0, rowChanged: 0, syncs: 0, statuses: [], tabs: [], ajax: [], reply: null, delay: null };
function note(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'me', AUTHOR_NAME: '', CREATED_AT: '2026-12-1' + (id % 10) + ' 10:00:00', NOTE_TEXT: 'note ' + id }, o || {}); }
function withFile(n, name, size, mime, fid) { n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime; n.ATTACH_FILE_ID = fid ? String(fid) : null; n.ATTACH_SHA256 = 'cd'.repeat(32); return n; }
// $.ajax: T.reply(rec) answers {ok: json} or {fail: status, json}, after T.delay(rec) ms; each request kept in T.ajax
$.ajax = function (o) {
    var rec = { url: o.url || '', method: o.method || 'GET', data: o.data, o: o };
    T.ajax.push(rec);
    var d = $.Deferred();
    setTimeout(function () {
        var r = T.reply ? T.reply(rec) : { ok: { status: 'success' } };
        if (r.fail !== undefined) d.reject({ status: r.fail, statusText: r.st || 'error', responseJSON: r.json || null, responseText: JSON.stringify(r.json || {}) }, r.st || 'error');
        else d.resolve(r.ok);
    }, T.delay ? T.delay(rec) : 1);
    var p = d.promise();
    p.abort = function () { };
    return p;
};
function body(rec) { try { return JSON.parse(rec.data); } catch (e) { return null; } }
function sent(action) { return T.ajax.filter(function (r) { var b = body(r); return b && b.action === action; }); }
function sentText() { return T.ajax.map(function (r) { return r.method + ' ' + r.data; }).join(' | '); }
window.PenumbraPeople = { search: function (t, done) { done([]); }, rowHtml: function () { return ''; }, rowLabel: function () { return ''; }, pillHtml: function () { return ''; } };
function item(id) { return $('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }
function ids() { return $('#jfLiveList .jf-file').map(function () { return this.getAttribute('data-note-id'); }).get().join(','); }
function listText() { return $('#jfLiveList').text(); }
function line() { var $l = $('#jfTextLine'); return $l.prop('hidden') ? null : $l.text(); }
function said() { return $('#jfAnnounce').text(); }
function found() { return $('#jfFound').text(); }   // (2026-12-24, frows) in the filter's own frame: how many of how many, or that it is looking
function paint() { renderFilesTab(); }
function NOT_INSIDE(q) { return 'No file\u2019s name or note matches \u201c' + q + '\u201d. The words inside the files were not searched.'; }   // (2026-12-23, fsweep) no answer: never "No files match"
function typeIn(v) { var el = $('#jfFilter')[0]; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
// Six notes with files (one stored before the file store: no file ID); text.st as given (a file read whole: not in it)
function tbase(st, noText) {
    notesCache = [
        withFile(note(1, { CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Doe', NOTE_TEXT: 'the minutes' }), 'board minutes.pdf', 3000, 'application/pdf', 201),
        withFile(note(2, { CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park', NOTE_TEXT: 'the badge' }), 'badge.pdf', 1000, 'application/pdf', 202),
        withFile(note(3, { CREATED_BY: 'me', NOTE_TEXT: 'Caf\u00e9 menu' }), 'Caf\u00e9 menu.docx', 500, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 203),
        withFile(note(4, { CREATED_BY: 'lee', NOTE_TEXT: 'plain' }), 'plain.txt', 400, 'text/plain', 204),
        withFile(note(5, { CREATED_BY: 'kim', NOTE_TEXT: 'a scan' }), 'scan.pdf', 600, 'application/pdf', 205),
        withFile(note(6, { CREATED_BY: 'lee', NOTE_TEXT: 'old one' }), 'legacy.txt', 300, 'text/plain', 0)
    ];
    installedState = true;
    _filesInfo = { kept_days: 30, deleted: 0, zip: { max_files: 500, max_bytes: 104857600 }, history: false, types: [],
        settings: { can_edit: false, versions_max: 50, warn_days: 30 }, meta: {} };
    if (!noText) _filesInfo.text = { on: true, st: st || {} };
    _fl = flFresh();
    T.ajax = []; T.reply = null; T.delay = null; T.me = 'me'; T.admin = false;
    $('#journalFilesBody').empty();
}
var HITS = {
    'quick fox': { status: 'success', terms: ['quick', 'fox'], more: false, st: { '205': 'n', '204': 'l' },
        hits: { '201': { t: [0, 1], s: [['\u2026the ', 0], ['quick', 1], [' brown <b>', 0], ['fox', 1], ['\u2026', 0]] }, '999': { t: [0, 1], s: [['not listed', 0]] } } },
    'board quick': { status: 'success', terms: ['board', 'quick'], more: false, st: {},
        hits: { '201': { t: [1], s: [['quick', 1]] }, '202': { t: [1], s: [['quick', 1]] } } }
};
function searchReply(map) {
    return function (rec) {
        var b = body(rec);
        if (b && b.action === 'files_search') return map[b.q] || { ok: { status: 'success', terms: [], hits: {}, st: {}, more: false } };
        return { ok: { status: 'success', read: 0, st: {}, left: [] } };
    };
}

// ---- O: no text columns (no text key, or text off): the tab as it was, nothing asked
function runOff() {
    tbase(null, true);
    paint();
    ok('O-placeholder', $('#jfFilter').attr('placeholder') === 'Search names and notes' && /^Finds a file by its name, type or note, the person, the row\. Words in quotes/.test($('#jfFilterTip').attr('title')), $('#jfFilter').attr('placeholder') + ' / ' + $('#jfFilterTip').attr('title'));
    ok('O-nothing-read', !T.ajax.length, sentText());
    typeIn('zebra');
    return wait(700).then(function () {
        ok('O-nothing-searched', !T.ajax.length && line() === null, sentText());
        ok('O-names-only', listText() === 'No files match \u201czebra\u201d.' && said() === '0 files match.', listText() + ' / ' + said());
        typeIn('');
        return wait(700);
    }).then(function () {
        tbase({ '201': 'u' }); _filesInfo.text.on = false;
        paint();
        typeIn('zebra');
        return wait(700);
    }).then(function () {
        ok('O-off-nothing', !T.ajax.length && line() === null && $('#jfFilter').attr('placeholder') === 'Search names and notes', sentText());
        typeIn('');
        return wait(700);
    });
}

// ---- R: the files listed that were not read yet, read as the tab is drawn
function runRead() {
    tbase({ '201': 'u', '203': 'u', '204': 'n', '206': 'u' });   // 206: on no note listed
    var n = 0;
    T.reply = function (rec) {
        var b = body(rec);
        if (!b || b.action !== 'files_text_read') return { ok: { status: 'success' } };
        n++;
        if (n === 1) return { ok: { status: 'success', read: 1, st: { '201': '' }, left: [203] } };
        return { ok: { status: 'success', read: 0, st: {}, left: [203] } };
    };
    paint();
    var r0 = T.ajax[0], b0 = r0 && body(r0);
    ok('R-asked', T.ajax.length === 1 && r0.method === 'POST' && r0.o.contentType === 'application/json' && r0.url === 'manage_journal.php'
        && b0.action === 'files_text_read' && b0.report_id === 'rpt1' && JSON.stringify(b0.file_ids) === '[201,203]', sentText());
    paint();
    ok('R-once-at-a-time', T.ajax.length === 1, 'drawn again while it is asked: ' + sentText());
    return wait(60).then(function () {
        var st = _filesInfo.text.st;
        ok('R-st', st['201'] === undefined && st['203'] === 'u' && st['204'] === 'n', JSON.stringify(st));
        var r1 = T.ajax[1], b1 = r1 && body(r1);
        ok('R-left-asked-again', T.ajax.length === 2 && b1 && b1.action === 'files_text_read' && JSON.stringify(b1.file_ids) === '[203]', sentText());
        return wait(60);
    }).then(function () {
        ok('R-none-read-stops', T.ajax.length === 2, 'nothing read: not asked again at once; ' + sentText());
        paint();
        return wait(60);
    }).then(function () {
        var b2 = T.ajax[2] && body(T.ajax[2]);
        ok('R-redrawn-left', T.ajax.length === 3 && b2 && JSON.stringify(b2.file_ids) === '[203]', sentText());
        // a file the answer leaves out (another reading had it): not asked again while the tab is open
        T.reply = function () { return { ok: { status: 'success', read: 0, st: {}, left: [] } }; };
        paint();
        return wait(60);
    }).then(function () {
        var nBefore = T.ajax.length;
        paint();
        return wait(60).then(function () { ok('R-tried-once', T.ajax.length === nBefore, sentText()); });
    }).then(function () {
        // what an answer says a file is: kept (a scan: never asked again)
        tbase({ '202': 'u' });
        T.reply = function () { return { ok: { status: 'success', read: 1, st: { '202': 'n' }, left: [] } }; };
        paint();
        return wait(60);
    }).then(function () {
        ok('R-kept-state', _filesInfo.text.st['202'] === 'n' && T.ajax.length === 1, JSON.stringify(_filesInfo.text.st) + ' ' + sentText());
        paint();
        return wait(60);
    }).then(function () {
        ok('R-not-again', T.ajax.length === 1, sentText());
        // a refusal or a failure changes nothing
        tbase({ '202': 'u' });
        T.reply = function () { return { fail: 500, json: { status: 'error', message: 'no' } }; };
        paint();
        return wait(60);
    }).then(function () {
        ok('R-fail-quiet', _filesInfo.text.st['202'] === 'u' && line() === null && T.ajax.length === 1, JSON.stringify(_filesInfo.text.st));
        // one call at a time: a file listed while one is asked is asked for once it is answered (the next drawing)
        tbase({ '201': 'u' });
        T.reply = function () { return { ok: { status: 'success', read: 1, st: { '201': '' }, left: [] } }; };
        T.delay = function () { return 100; };
        paint();
        notesCache = notesCache.concat([withFile(note(7), 'new.pdf', 10, 'application/pdf', 207)]);
        _filesInfo.text.st['207'] = 'u';
        paint();
        ok('R-one-call-at-a-time', T.ajax.length === 1, sentText());
        return wait(200);
    }).then(function () {
        paint();
        var b = T.ajax[1] && body(T.ajax[1]);
        ok('R-then-the-new-one', T.ajax.length === 2 && b && JSON.stringify(b.file_ids) === '[207]', sentText());
        T.delay = null;
        return wait(200);
    }).then(function () {
        // at most 200 a call
        tbase({});
        var st = {};
        for (var i = 0; i < 230; i++) { notesCache.push(withFile(note(100 + i), 'f' + i + '.txt', 10, 'text/plain', 1000 + i)); st[1000 + i] = 'u'; }
        _filesInfo.text.st = st;
        T.reply = function () { return { ok: { status: 'success', read: 0, st: {}, left: [] } }; };
        paint();
        var b = T.ajax[0] && body(T.ajax[0]);
        ok('R-cap', T.ajax.length === 1 && b && b.file_ids.length === 200 && b.file_ids[0] === 1000, b && b.file_ids.length);
        return wait(60);
    });
}

// ---- S: the filter's words looked for inside the files
function runSearch() {
    tbase({ '205': 'n' });
    T.reply = searchReply({ 'quick fox': { ok: HITS['quick fox'] }, 'board quick': { ok: HITS['board quick'] } });
    paint();
    ok('S-placeholder', $('#jfFilter').attr('placeholder') === 'Search names, notes and words inside' && /^Finds a file by its name, type or note, the person, the row, or words inside the file\. .*"annual report"/.test($('#jfFilterTip').attr('title')) && !$('#jfFilter').attr('title'), $('#jfFilter').attr('placeholder') + ' / ' + $('#jfFilterTip').attr('title'));
    ok('S-no-unread', !T.ajax.length, sentText());
    typeIn('quick fox');
    return wait(200).then(function () {
        ok('S-looking-list', listText() === 'Looking for \u201cquick fox\u201d inside the files\u2026', listText());
        ok('S-looking-line', found() === 'Searching\u2026' && line() === 'Not searched inside: 1 without text (scans).', found() + ' / ' + line());   // (frows) said in the filter's frame: the list stays where it is
        ok('S-rests-first', !T.ajax.length && said() === '', 'asked once the typing rests: ' + sentText() + ' / ' + said());
        return wait(400);
    }).then(function () {
        var r = T.ajax[0], b = r && body(r);
        ok('S-post', T.ajax.length === 1 && r.method === 'POST' && r.o.contentType === 'application/json' && r.url === 'manage_journal.php'
            && b.action === 'files_search' && b.report_id === 'rpt1' && b.q === 'quick fox', sentText());
        ok('S-found', ids() === '1', ids());
        var $in = item(1).find('.jf-inside');
        ok('S-inside', $in.length === 1 && $in.find('.jf-inside-lbl').text() === 'Inside the file:' && $in.find('mark.jf-hit').length === 2
            && $in.find('mark.jf-hit').eq(0).text() === 'quick' && $in.find('mark.jf-hit').eq(1).text() === 'fox', $in.html());
        ok('S-inside-escaped', $in.text() === 'Inside the file: \u2026the quick brown <b>fox\u2026' && !$in.find('b').length, $in.text());
        ok('S-said', said() === '1 file matches.', said());
        ok('S-st-taken', _filesInfo.text.st['204'] === 'l' && _filesInfo.text.st['205'] === 'n', JSON.stringify(_filesInfo.text.st));
        ok('S-line-why', line() === 'Not searched inside: 1 without text (scans), 1 locked with a password.' && found() === '1 of 6', line() + ' / ' + found());
        // new words: the last answer is not theirs - nothing of it shown while they are looked for
        typeIn('zebra yak');
        return wait(200);
    }).then(function () {
        ok('S-old-answer-not-shown', listText() === 'Looking for \u201czebra yak\u201d inside the files\u2026' && !$('#jfLiveList .jf-inside').length, listText());
        return wait(500);
    }).then(function () {
        // a word in the name, a word inside: both needed, each found somewhere
        typeIn('board quick');
        return wait(700);
    }).then(function () {
        ok('S-name-and-inside', ids() === '1' && said() === '1 file matches.', ids() + ' / ' + said());
        ok('S-inside-only-one', item(1).find('mark.jf-hit').text() === 'quick', item(1).find('.jf-inside').text());
        // the same words again (a space typed): the answer kept, nothing asked, the count said at once
        var n = T.ajax.length;
        typeIn('board quick ');
        return wait(200).then(function () {
            ok('S-kept-said', said() === '1 file matches.' && ids() === '1', said());
            return wait(500);
        }).then(function () { ok('S-kept-not-asked', T.ajax.length === n, sentText()); });
    }).then(function () {
        // the filter's own words: accents and a phrase's quotes off; one letter is a word of its own
        typeIn('CAFE');
        return wait(200);
    }).then(function () {
        ok('S-accent-name', ids() === '3', ids());
        typeIn('"badge"');
        return wait(200);
    }).then(function () {
        ok('S-quotes-name', ids() === '2', ids());
        return wait(500);
    }).then(function () {
        var n = T.ajax.length;
        typeIn('caf\u00e9');
        return wait(700).then(function () {
            ok('S-accent-typed', ids() === '3', ids());
            var b = body(T.ajax[T.ajax.length - 1]);
            ok('S-asked-as-typed', T.ajax.length === n + 1 && b.q === 'caf\u00e9', sentText());
        });
    }).then(function () {
        var n = T.ajax.length;
        typeIn('q');
        return wait(700).then(function () {
            var b = body(T.ajax[T.ajax.length - 1]);   // (2026-12-23, fsweep) a letter is a word of its own: asked too
            ok('S-one-letter', T.ajax.length === n + 1 && b.q === 'q' && said() === '0 files match.' && line() === null, sentText() + ' / ' + said() + ' / ' + line());
            typeIn(' " q " ');
            return wait(700);
        }).then(function () { ok('S-one-letter-quoted', T.ajax.length === n + 2 && body(T.ajax[n + 1]).q === '" q "', sentText()); });
    }).then(function () {
        var n = T.ajax.length;
        typeIn('""');   // (2026-12-23, fsweep) quotes with nothing in them are no word: not asked, all files listed
        return wait(700).then(function () { ok('FS-quotes-alone-not-asked', T.ajax.length === n && line() === null && ids() === '6,5,4,3,2,1', sentText() + ' / ' + ids() + ' / ' + line()); });
    }).then(function () {
        typeIn('zebra cat ');
        return wait(700);
    }).then(function () {
        var b = body(T.ajax[T.ajax.length - 1]);
        ok('S-trailing-space', b && b.q === 'zebra cat' && listText() === 'No files match \u201czebra cat\u201d.' && said() === '0 files match.' && line() !== 'Looking for the words inside the files\u2026', sentText() + ' / ' + listText());
        typeIn('');
        return wait(700);
    }).then(function () {
        ok('S-cleared', ids() === '6,5,4,3,2,1' && line() === null && said() === '', ids() + ' / ' + line());
    });
}

// ---- A: answers that are not the newest, errors, and what the line says
function runAnswers() {
    tbase({ '201': 'c', '202': 'f', '203': 's' });
    var A = {
        'abc': { ok: { status: 'success', terms: ['abc'], hits: { '202': { t: [0], s: [['abc', 1]] } }, st: { '202': 'f' }, more: false } },
        'abd': { ok: { status: 'success', terms: ['abd'], hits: { '204': { t: [0], s: [['abd', 1]] } }, st: { '201': 'c', '202': 'f', '203': 's' }, more: false } },
        'zzz top': { ok: { status: 'error', message: 'Searching is <off>.' } },
        'zzz fail': { fail: 500, json: { status: 'error', message: 'Server said no.' } },
        'zzz gone': { fail: 0, st: 'abort' },   // stopped on purpose; no answer at all is FS-no-answer
        'many': { ok: { status: 'success', terms: ['many'], hits: { '201': { t: [0], s: [['many', 1]] }, '204': { t: [0] } }, st: { '201': 'c', '202': 'f', '203': 's' }, more: true } }
    };
    T.reply = searchReply(A);
    T.delay = function (rec) { var b = body(rec); return (b && b.q === 'abc') ? 600 : 1; };
    paint();
    typeIn('abc');
    return wait(450).then(function () {
        typeIn('abd');
        return wait(1000);
    }).then(function () {
        ok('A-newest-wins', ids() === '4' && _fl.tx && _fl.tx.q === 'abd' && sent('files_search').length === 2, ids() + ' / ' + (_fl.tx && _fl.tx.q));
        // an older answer that lands after other words were typed (before they are asked): dropped - the list still looking
        // for the new words, or still showing what was found for them
        T.delay = function (rec) { var b = body(rec); return (b && b.q === 'abc') ? 700 : 1; };
        typeIn('abc');
        return wait(900).then(function () {
            typeIn('abx');
            return wait(300);   // 150 ms: the list for abx; 200 ms: abc's answer lands; abx asked at 400 ms
        }).then(function () {
            ok('A-older-answer-dropped', listText() === 'Looking for \u201cabx\u201d inside the files\u2026' && _fl.tx && _fl.tx.q === 'abd', listText() + ' / ' + (_fl.tx && _fl.tx.q));
            return wait(400);
        }).then(function () {
            ok('A-then-answered', listText() === 'No files match \u201cabx\u201d.' && _fl.tx && _fl.tx.q === 'abx', listText());
            typeIn('abd');
            return wait(700);
        }).then(function () {
            var n = sent('files_search').length;
            typeIn('abc');
            return wait(900).then(function () {
                typeIn('abd');
                return wait(300);
            }).then(function () {
                ok('A-older-answer-keeps-found', ids() === '4' && _fl.tx && _fl.tx.q === 'abd', ids() + ' / ' + (_fl.tx && _fl.tx.q));
                return wait(400);
            }).then(function () { ok('A-found-not-asked-again', ids() === '4' && sent('files_search').length === n + 1, sentText()); });
        });
    }).then(function () {
        ok('A-line-states', line() === 'Not searched inside: 1 picture, 1 not readable. Searched in part: 1 file that is very long or could not be read to the end.', line());
        T.delay = null;
        typeIn('zzz top');
        return wait(700);
    }).then(function () {
        ok('A-error-line', line() === 'Searching is <off>. Search again' && !$('#jfTextLine b, #jfTextLine off').length, line());
        ok('A-error-names', listText() === NOT_INSIDE('zzz top'), listText());
        ok('A-error-said', said() === '0 files match. Searching is <off>.', said());
        typeIn('zzz fail');
        return wait(700);
    }).then(function () {
        ok('A-fail-line', line() === 'Server said no. Search again' && listText() === NOT_INSIDE('zzz fail') && said() === '0 files match. Server said no.', line() + ' / ' + said());
        // an error is asked again when the words are typed again
        var n = sent('files_search').length;
        typeIn('zzz fai'); typeIn('zzz fail');
        return wait(700).then(function () { ok('A-error-asked-again', sent('files_search').length === n + 1, sentText()); });
    }).then(function () {
        typeIn('zzz gone');
        return wait(700);
    }).then(function () {
        ok('A-aborted-quiet', line() !== null && line().indexOf('could not be searched') < 0 && listText() === NOT_INSIDE('zzz gone'), line());
        typeIn('many');
        return wait(700);
    }).then(function () {
        ok('A-more', ids() === '4,1' && /A line of the text is shown for 1 of the 2 files that match inside\.$/.test(line()), ids() + ' / ' + line());
        // no file stored in the file store on the notes listed: nothing to look inside
        tbase({});
        notesCache = [withFile(note(1), 'old.txt', 10, 'text/plain', 0), withFile(note(2), 'older.txt', 10, 'text/plain', null)];
        T.reply = searchReply({});
        paint();
        typeIn('older');
        return wait(700);
    }).then(function () {
        ok('A-no-stored-files', !T.ajax.length && ids() === '2' && said() === '1 file matches.' && line() === null, sentText() + ' / ' + said());
        typeIn('');
        return wait(700);
    }).then(function () {
        // a file still being read: said, and read
        tbase({ '203': 'u', '205': 'u' });
        T.reply = function (rec) { var b = body(rec); return (b && b.action === 'files_text_read') ? { ok: { status: 'success', read: 0, st: {}, left: [] } } : { ok: { status: 'success', terms: ['x'], hits: {}, st: { '203': 'u', '205': 'u' }, more: false } }; };
        paint();
        typeIn('menu x');
        return wait(700);
    }).then(function () {
        ok('A-being-read', line() === '2 files are still being read.', line());
        typeIn('');
        return wait(700);
    });
}

// ---- W: files read while the words are looked for: looked for again
function runReread() {
    tbase({ '203': 'u' });
    var n = 0, reply = function (rec) {
        var b = body(rec);
        if (b && b.action === 'files_text_read') return { ok: { status: 'success', read: 1, st: { '203': '' }, left: [] } };
        n++;
        return { ok: { status: 'success', terms: ['quick'], st: {}, more: false, hits: n === 1 ? { '201': { t: [0], s: [['quick', 1]] } } : { '201': { t: [0], s: [['quick', 1]] }, '203': { t: [0], s: [['quick', 1]] } } } };
    };
    T.reply = reply;
    T.delay = function (rec) { var b = body(rec); return (b && b.action === 'files_text_read') ? 900 : 1; };
    paint();
    typeIn('quick');
    return wait(600).then(function () {
        ok('W-first', ids() === '1' && sent('files_search').length === 1, ids());
        return wait(600);
    }).then(function () {
        ok('W-again-after-read', sent('files_search').length === 2 && ids() === '3,1' && said() === '2 files match.', ids() + ' / ' + sentText());
        typeIn('');
        return wait(700);
    }).then(function () {
        // read while a search is on its way: that one dropped, the words looked for again
        tbase({ '203': 'u' });
        n = 0; T.reply = reply;
        T.delay = function (rec) { var b = body(rec); return (b && b.action === 'files_text_read') ? 500 : 300; };
        paint();
        typeIn('quick');
        return wait(1300);
    }).then(function () {
        ok('W-again-in-flight', sent('files_search').length === 2 && ids() === '3,1' && _fl.tq === '', ids() + ' / ' + sentText());
        typeIn('');
        return wait(700);
    }).then(function () {
        // the two answers the other way round (the first asked lands last): the newer one stands
        tbase({ '203': 'u' });
        var asked = 0, Q = function (f) { return { t: [0], s: [['quick', 1]] }; };
        T.delay = function (rec) { var b = body(rec); if (b && b.action === 'files_text_read') return 500; rec.idx = ++asked; return rec.idx === 1 ? 900 : 1; };
        T.reply = function (rec) {
            var b = body(rec);
            if (b && b.action === 'files_text_read') return { ok: { status: 'success', read: 1, st: { '203': '' }, left: [] } };
            return { ok: { status: 'success', terms: ['quick'], st: {}, more: false, hits: rec.idx === 1 ? { '201': Q() } : { '201': Q(), '203': Q() } } };   // the first asked: before 203 was read
        };
        paint();
        typeIn('quick');
        return wait(1700);
    }).then(function () {
        ok('W-out-of-order', sent('files_search').length === 2 && ids() === '3,1', ids() + ' / ' + sentText());
        typeIn('');
        return wait(700);
    }).then(function () {
        // nothing found, then a file read: the list says it is looking again (not "no files match") till the answer
        tbase({ '203': 'u' });
        var k = 0;
        T.reply = function (rec) {
            var b = body(rec);
            if (b && b.action === 'files_text_read') return { ok: { status: 'success', read: 1, st: { '203': '' }, left: [] } };
            k++;
            return { ok: { status: 'success', terms: ['zzz'], st: {}, more: false, hits: k === 1 ? {} : { '203': { t: [0], s: [['zzz', 1]] } } } };
        };
        T.delay = function (rec) { var b = body(rec); if (b && b.action === 'files_text_read') return 600; return k === 0 ? 1 : 300; };
        paint();
        typeIn('zzz');
        return wait(500).then(function () {
            ok('W-empty-first', listText() === 'No files match \u201czzz\u201d.', listText());
            return wait(200);
        }).then(function () {
            ok('W-empty-looks-again', listText() === 'Looking for \u201czzz\u201d inside the files\u2026', listText());
            return wait(400);
        }).then(function () {
            ok('W-empty-then-found', ids() === '3', ids());
            typeIn('');
            return wait(700);
        });
    }).then(function () {
        // the tab's info fetched again meanwhile: the answer for the old one dropped
        tbase({});
        T.reply = searchReply({ 'quick fox': { ok: HITS['quick fox'] } });
        T.delay = function () { return 300; };
        paint();
        typeIn('quick fox');
        return wait(500).then(function () {   // asked at 400 ms, its answer at 700
            _filesInfo = $.extend({}, _filesInfo, { text: { on: true, st: {} } });
            return wait(300);
        });
    }).then(function () {
        ok('W-info-changed-asked-again', !_fl.tx && sent('files_search').length === 2 && _fl.tq === 'quick fox' && listText() === 'Looking for \u201cquick fox\u201d inside the files\u2026', sentText() + ' / ' + listText());
        return wait(400);
    }).then(function () {
        ok('W-info-changed-found', _fl.tx && _fl.tx.q === 'quick fox' && ids() === '1' && item(1).find('.jf-inside').length === 1 && said() === '1 file matches.', ids() + ' / ' + said());
        typeIn('');
        return wait(1000);
    }).then(function () {
        // ...and read again with the words inside off: the names only, nothing asked again, nothing left looking
        tbase({});
        T.reply = searchReply({ 'quick fox': { ok: HITS['quick fox'] } });
        T.delay = function () { return 300; };
        paint();
        typeIn('quick fox');
        return wait(500).then(function () {
            _filesInfo = $.extend({}, _filesInfo, { text: { on: false } });
            return wait(500);
        });
    }).then(function () {
        ok('W-info-off', sent('files_search').length === 1 && !_fl.tq && line() === null && listText() === 'No files match \u201cquick fox\u201d.', sentText() + ' / ' + listText() + ' / ' + line());
        T.delay = null;
        typeIn('');
        return wait(700);
    });
}
// ---- FS (2026-12-23, fsweep): the filter's words by the server's own rule, a file's kind in plain words, no answer at all, a file new on the list
// [typed, the terms, the ones past the twelfth]: made with penumbra_filetext.php pnbft_terms (a change there changes these)
var FS_TERMS = [
        ["Exhibit B", ["exhibit", "b"], []],
        ["Phase 2, Part C", ["phase", "2", "part", "c"], []],
        ["C++ code", ["c++", "code"], []],
        ["5% of (b) #5 $5", ["5%", "of", "b", "#5", "$5"], []],
        ["budget - 2026", ["budget", "2026"], []],
        ["&", ["&"], []],
        ["- -", ["-"], []],
        ["R & D", ["r", "d"], []],
        ["\"Exhibit C\" b, 2026 2026", ["exhibit c", "b", "2026"], []],
        ["\"\"", [], []],
        ["\u201cbrown fox\u201d ran", ["brown fox", "ran"], []],
        ["\"open quote runs on", ["open quote runs on"], []],
        ["one\"two three\"four", ["one", "two three", "four"], []],
        ["J\u00f8rgensen budget, 2026", ["jorgensen", "budget", "2026"], []],
        [".pdf", ["pdf"], []],
        ["b's", ["b's"], []],
        ["[1]", ["1"], []],
        ["a\u00a0b", ["a", "b"], []],
        ["\"  spaced   phrase \"", ["spaced phrase"], []],
        ["\u20ac5", ["\u20ac5"], []],
        ["w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14, (w15) W1", ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", "w10", "w11", "w12"], ["w13", "w14", "w15"]]
];
function fsInfo() { _filesInfo = $.extend(true, {}, _filesInfo); }   // the list read again
function runFsweep() {
    window.penumbraFold = function (t) { return String(t).toLowerCase().replace(/\u00f8/g, 'o').replace(/\u00e9/g, 'e'); };   // main.js's, as far as these need it
    var bad = FS_TERMS.filter(function (v) { var t = flTerms(v[0]); return JSON.stringify([t.terms, t.left]) !== JSON.stringify([v[1], v[2]]); });
    ok('FS-terms-as-the-server', !bad.length, bad.map(function (v) { return v[0] + ' -> ' + JSON.stringify(flTerms(v[0])); }).join(' | '));
    var In = function (t, h) { return flTermIn(t)(flFold(h)); };
    ok('FS-one-letter-is-a-word', In('b', 'exhibit b.pdf') && !In('b', 'badge budget') && In('exhibit b', 'an Exhibit B, signed') && !In('exhibit b', 'exhibit budget') && !In('5%', '15% off') && In('c++', 'c++ code') && In('budget', 'budgets'), '');
    ok('FS-fold-by-the-app', flFold('J\u00d8RGENSEN Caf\u00e9') === 'jorgensen cafe', flFold('J\u00d8RGENSEN Caf\u00e9'));
    tbase({});
    notesCache = notesCache.concat([
        withFile(note(11, { NOTE_TEXT: 'signed\ncopy' }), 'exhibit b.pdf', 10, 'application/pdf', 211), withFile(note(12, { NOTE_TEXT: 'x' }), 'exhibit budget 2026.pdf', 10, 'application/pdf', 212),
        withFile(note(13, { NOTE_TEXT: 'x' }), 'S\u00f8ren.xlsx', 10, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 213), withFile(note(14, { NOTE_TEXT: 'x' }), 'deck.pptx', 10, 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 214),
        withFile(note(15, { NOTE_TEXT: 'x' }), 'site.jpg', 10, 'image/jpeg', 215)]);
    var kinds = {}, found = function (q) { _fl.q = q; var r = flFilter(flSorted()).map(function (x) { return +x.id; }).sort(function (a, b) { return a - b; }).join(','); _fl.q = ''; return r; };
    ['application', 'document', 'office', 'openxmlformats', 'form', 'pdf', 'word', 'excel', 'powerpoint', 'picture', 'image', 'spreadsheet'].forEach(function (q) { kinds[q] = found(q); });
    ok('FS-kind-never-the-raw-type', kinds.application === '' && kinds.document === '' && kinds.office === '' && kinds.openxmlformats === '' && kinds.form === '', JSON.stringify(kinds));
    ok('FS-kind-in-plain-words', kinds.pdf === '1,2,5,11,12' && kinds.word === '3' && kinds.excel === '13' && kinds.powerpoint === '14' && kinds.picture === '15' && kinds.image === '15' && kinds.spreadsheet === '13', JSON.stringify(kinds));
    // (2026-12-25, jfkinds) a photo, a scan, an email and an Outlook message: by the words people have for them, never by the raw type
    var _before = notesCache, _kw = {};
    notesCache = notesCache.concat([withFile(note(16, { NOTE_TEXT: 'x' }), 'a.heic', 10, 'image/heic', 216), withFile(note(17, { NOTE_TEXT: 'x' }), 'b.tif', 10, 'image/tiff', 217),
        withFile(note(18, { NOTE_TEXT: 'x' }), 'c.eml', 10, 'message/rfc822', 218), withFile(note(19, { NOTE_TEXT: 'x' }), 'd.msg', 10, 'application/vnd.ms-outlook', 219), withFile(note(20, { NOTE_TEXT: 'x' }), 'e.heif', 10, 'image/heif', 220)]);
    ['photo', 'scan', 'picture', 'image', 'email', 'mail', 'message', 'outlook', 'rfc822', 'vnd', 'application'].forEach(function (q) { _kw[q] = found(q); });
    ok('JK-kind-words', _kw.photo === '16,20' && _kw.scan === '5,17' && _kw.picture === '15,16,17,20' && _kw.image === '15,16,17,20' && _kw.email === '18,19' && _kw.mail === '18,19' && _kw.message === '18,19' && _kw.outlook === '19'
        && _kw.rfc822 === '' && _kw.vnd === '' && _kw.application === '', JSON.stringify(_kw));
    notesCache = _before;
    ok('FS-names-by-the-rule', found('exhibit b') === '11' && found('"exhibit b"') === '11' && found('budget, 2026') === '12' && found('(budget)') === '12' && found('soren') === '13' && found('"signed copy"') === '11' && found('budget - 2026') === '12',
        [found('exhibit b'), found('"exhibit b"'), found('budget, 2026'), found('(budget)'), found('soren'), found('"signed copy"'), found('budget - 2026')].join(' / '));
    // no answer at all (status 0, not stopped on purpose): said, asked again with its button
    var dead = true;
    T.reply = function (rec) { var b = body(rec); return dead ? { fail: 0 } : { ok: { status: 'success', terms: ['zebra'], more: false, st: {}, hits: { '201': { t: [0], s: [['zebra', 1]] } } } }; };
    paint();
    typeIn('zebra');
    return wait(700).then(function () {
        ok('FS-no-answer', /^The words inside the files could not be searched\./.test(line() || '') && listText() === NOT_INSIDE('zebra') && /could not be searched/.test(said()) && $('#jfTextLine .jf-again').length === 1, line() + ' / ' + listText() + ' / ' + said());
        dead = false;
        var n = sent('files_search').length;
        $('#jfTextLine .jf-again')[0].focus();
        $('#jfTextLine .jf-again').trigger('click');
        return wait(50).then(function () { ok('FS-search-again', sent('files_search').length === n + 1 && ids() === '1' && line() === null && said() === '1 file matches.' && document.activeElement === $('#jfFilter')[0], ids() + ' / ' + line() + ' / ' + said()); });
    }).then(function () {
        // a file that comes into the list (restored, somebody else's, read already): looked inside too, what was found staying meanwhile
        var n = sent('files_search').length;
        fsInfo(); loadFilesTab();
        ok('FS-same-files-not-asked', sent('files_search').length === n, 'the list read again with the same files: ' + sentText());
        notesCache = notesCache.concat([withFile(note(20, { NOTE_TEXT: 'back' }), 'restored.pdf', 10, 'application/pdf', 220)]);
        fsInfo();
        T.reply = function () { return { ok: { status: 'success', terms: ['zebra'], more: false, st: {}, hits: { '201': { t: [0], s: [['zebra', 1]] }, '220': { t: [0], s: [['zebra', 1]] } } } }; };
        T.delay = function () { return 100; };
        loadFilesTab();
        ok('FS-new-file-asked', sent('files_search').length === n + 1 && ids() === '1', 'what was found stays: ' + ids() + ' / ' + sentText());
        return wait(200).then(function () { ok('FS-new-file-found', ids() === '20,1' || ids() === '1,20', ids()); T.delay = null; });
    }).then(function () {
        // stopped on purpose (other words typed, the page left): nothing is said
        T.reply = function () { return { fail: 0, st: 'abort' }; };
        typeIn('zebra stopped');
        return wait(700);
    }).then(function () {
        ok('FS-stopped-on-purpose', line() === null && said() === '0 files match.' && listText() === NOT_INSIDE('zebra stopped'), line() + ' / ' + said() + ' / ' + listText());
        // words past the twelfth: named, by the server's answer or the page's own count
        T.reply = function () { return { ok: { status: 'success', terms: ['w1'], hits: {}, st: {}, more: false, dropped: ['m<b>13', 'm14'] } }; };
        typeIn('w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 m13 m14');
        return wait(700);
    }).then(function () {
        ok('FS-dropped-named', line() === 'Only the first 12 words are looked for, not \u201cm<b>13\u201d, \u201cm14\u201d.', line());
        tbase(null, true);
        paint();
        typeIn('w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 m13 m14 m15 m16 m17 m18 m19');
        return wait(700);
    }).then(function () {
        ok('FS-dropped-without-the-server', !T.ajax.length && line() === 'Only the first 12 words are looked for, not \u201cm13\u201d, \u201cm14\u201d, \u201cm15\u201d, \u201cm16\u201d, \u201cm17\u201d and 2 more.', line());
        // files read in part only: said of many too
        tbase({ '201': 'c', '202': 'c' });
        T.reply = function () { return { ok: { status: 'success', terms: ['zz'], hits: {}, st: { '201': 'c', '202': 'c' }, more: false } }; };
        paint();
        typeIn('zz');
        return wait(700);
    }).then(function () {
        ok('FS-read-in-part', line() === 'Searched in part: 2 files that are very long or could not be read to the end.', line());
        // the same words with a file's own hold form open and typed in, words read in the background: the form, its text and the caret stay
        tbase({ '201': 'u' });
        T.admin = true; _filesInfo.hold = { report: null, files: 6, held: 0, deleted: 0 }; _filesInfo.held = {};
        T.reply = function (rec) { var b = body(rec); return b.action === 'files_text_read' ? { ok: { status: 'success', read: 1, st: { '201': '' }, left: [] } } : { ok: { status: 'success', terms: ['badge'], hits: {}, st: {}, more: false } }; };
        T.delay = function (rec) { return body(rec).action === 'files_text_read' ? 900 : 1; };
        paint();
        typeIn('badge');
        return wait(600);
    }).then(function () {
        item(2).find('.jf-file-hold').trigger('click');
        var el = item(2).find('.jf-file-reason')[0];
        el.value = 'Records request'; el.dispatchEvent(new Event('input', { bubbles: true })); el.setSelectionRange(3, 5);
        var n = sent('files_search').length;
        return wait(600).then(function () {
            var now = item(2).find('.jf-file-reason')[0];
            ok('FS-hold-form-over-a-search', sent('files_search').length === n + 1 && now && now !== el && now.value === 'Records request' && document.activeElement === now && now.selectionStart === 3 && now.selectionEnd === 5,
                (now ? now.value + ' ' + now.selectionStart + '-' + now.selectionEnd : 'gone') + ' / ' + sentText());
        });
    }).then(function () { T.delay = null; T.admin = false; delete window.penumbraFold; typeIn(''); return wait(700); });
}
function finish() {
    var el = document.getElementById('out');
    el.textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
wireFilesMenu(); wireFilesTab(); wireFilesLive(); wireFilesDoc();
(window.FS_ONLY ? runFsweep() : runOff().then(runRead).then(runSearch).then(runAnswers).then(runReread).then(runFsweep))
    .catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(finish);
