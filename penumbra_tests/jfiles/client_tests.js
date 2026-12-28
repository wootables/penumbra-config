// jfpanel: the Files tab's page code (lifted whole from the staged penumbra_journal.js) driven through its own buttons,
// against a fake files_zip / file_history; then main.js's upload bar (fileUploadProgress) against a fake XMLHttpRequest.
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 300) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, n) {
    n = n || 4000;
    return new Promise(function (res) {
        (function go(i) { var v = false; try { v = fn(); } catch (e) { v = false; } if (v || i >= n) res(!!v); else setTimeout(function () { go(i + 1); }, 5); })(0);
    });
}
var enc = new TextEncoder();
function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
// a stored zip as the server makes one: _index.csv, then the files in the order asked
function mkzip(entries) {
    var parts = [], cd = [], off = 0;
    entries.forEach(function (e) {
        var nm = enc.encode(e.name), lh = new Uint8Array(30 + nm.length), dv = new DataView(lh.buffer);
        dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
        dv.setUint32(18, e.data.length, true); dv.setUint32(22, e.data.length, true); dv.setUint16(26, nm.length, true);
        lh.set(nm, 30);
        var ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
        cv.setUint32(20, e.data.length, true); cv.setUint32(24, e.data.length, true); cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true);
        ch.set(nm, 46);
        parts.push(lh, e.data); cd.push(ch); off += lh.length + e.data.length;
    });
    var cdSize = cd.reduce(function (s, c) { return s + c.length; }, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true);
    var all = parts.concat(cd, [end]), n = all.reduce(function (s, c) { return s + c.length; }, 0), out = new Uint8Array(n), o = 0;
    all.forEach(function (c) { out.set(c, o); o += c.length; });
    return out;
}
// ---- the page around the module
var DATA = {};   // note id -> its file's bytes
function note(id, o) {
    var n = $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', CREATED_AT: '2026-12-19 10:00:0' + (id % 10), NOTE_TEXT: 'note ' + id }, o || {});
    return n;
}
function withFile(n, name, size, mime, fid) {
    var b = new Uint8Array(size);
    for (var i = 0; i < size; i++) b[i] = (i * 7 + (+n.ID) * 13) & 255;
    DATA[n.ID] = b;
    n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime || 'text/plain'; n.ATTACH_FILE_ID = fid ? String(fid) : null;
    return n;
}
function shaAll(list) {
    return Promise.all(list.filter(function (n) { return n.ATTACH_NAME; }).map(function (n) {
        return crypto.subtle.digest('SHA-256', DATA[n.ID]).then(function (d) { n.ATTACH_SHA256 = hex(d); });
    }));
}
function baseNotes() {
    return [
        withFile(note(1, { NOTE_TEXT: 'the signed form' }), 'alpha report.pdf', 3000, 'application/pdf', 101),
        withFile(note(2, { SCOPE: 'row', ROW_LABEL: 'k1', CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Doe', NOTE_TEXT: 'row one' }), 'file10.txt', 1200, 'text/plain', 102),
        withFile(note(3, { PARENT_ID: '2', CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park', NOTE_TEXT: 'a reply' }), 'file2.txt', 900, 'text/plain', 103),
        note(4, { NOTE_TEXT: 'text only' }),
        withFile(note(5, { IS_PRIVATE: 1, NOTE_TEXT: 'between us' }), 'secret.txt', 100, 'text/plain', 105),
        withFile(note(6, { CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Doe', NOTE_TEXT: 'quarterly numbers' }), 'Beta.csv', 5000, 'text/csv', 106),
        withFile(note(7, { NOTE_TEXT: 'the chart' }), 'gamma.png', 2500, 'image/png', 107)
    ];
}
function info(o) {
    return $.extend(true, { kept_days: 30, deleted: 0, zip: { max_files: 500, max_bytes: 104857600 }, history: true,
        hold: { report: null, files: 6, held: 1, deleted: 0 }, held: { '107': { at: '2026-12-19 11:00:00', by: 'me', reason: 'audit' } } }, o || {});
}
var T = { loads: 0, expired: 0, saves: [], statuses: [], fetches: [], tabs: [], filters: [], ajax: [], reply: null, histReply: null };
// a save is a click on a blob link: kept here, never a download
var _cou = URL.createObjectURL.bind(URL), _lastBlob = null;
URL.createObjectURL = function (b) { _lastBlob = b; return _cou(b); };
HTMLAnchorElement.prototype.click = function () { if (this.download) T.saves.push({ name: this.download, size: _lastBlob ? _lastBlob.size : -1 }); };
// files_zip: T.reply(body, opts) answers, else the zip of the notes asked for
function zipFor(ids, spoil) {
    var ents = [{ name: '_index.csv', data: enc.encode('File,Note\r\n') }];
    ids.forEach(function (id) { var d = DATA[String(id)]; if (spoil === id) { d = d.slice(); d[0] ^= 1; } ents.push({ name: 'f' + id + '.bin', data: d }); });
    return mkzip(ents);
}
function zipResponse(z, hdrLen) {
    return new Response(z, { status: 200, headers: { 'Content-Type': 'application/zip', 'X-Penumbra-Zip-Bytes': String(hdrLen === undefined ? z.length : hdrLen),
        'Content-Disposition': 'attachment; filename="rpt1 files.zip"; filename*=UTF-8\'\'rpt1%20files.zip' } });
}
window.fetch = function (url, opts) {
    var body = JSON.parse(opts.body);
    T.fetches.push(body);
    if (T.reply) { var r = T.reply; T.reply = null; return r(body, opts); }
    return Promise.resolve(zipResponse(zipFor(body.note_ids)));
};
// file_history / files_deleted through $.ajax
$.ajax = function (o) {
    T.ajax.push(o.url || '');
    var d = $.Deferred();
    setTimeout(function () {
        if (/file_history/.test(o.url)) {
            var h = T.histReply || { status: 'success', file: { sha256: 'ab'.repeat(32), added_at: '2026-12-17 09:00:00' }, events: [
                { kind: 'hold', by: 'me', scope: 'file', reason: '<b>x</b>', at: '2026-12-19 12:00:00' },
                { kind: 'zip_stop', by: 'me', why: 'damaged', at: '2026-12-19 11:30:00' },
                { kind: 'refused', by: 'lee', by_name: 'Lee Park', why: 'no_access', at: '2026-12-19 11:20:00' },
                { kind: 'zip', by: 'me', files: 2, bytes: 2048, at: '2026-12-19 11:10:00' },
                { kind: 'added', by: 'kim', by_name: 'Kim Doe', at: '2026-12-17 09:00:00' }] };
            d.resolve(h);
        } else d.resolve({ status: 'success', ready: true, kept_days: 30, data: [], can_hold: true });
    }, 1);
    return d.promise();
};
window.confirm = function () { return true; };
function paint() { renderFilesTab(); }
function texts(sel) { return $(sel).map(function () { return $(this).text(); }).get(); }
function names() { return $('#jfLiveList .jf-file .journal-attach-chip').map(function () { return $(this).text(); }).get(); }
function setFilter(v) { $('#jfFilter').val(v).trigger('input'); return wait(200); }
function item(id) { return $('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }
function zipText() { return $('#jfZipLine .jf-zip-text').text(); }
function zipBtn() { return $('#jfZipBtn').text() + ' | ' + ($('#jfZipBtn').attr('title') || ''); }   // (2026-12-24, frows) its label, and in its tip how many files, how big, how many zips
function view(v) { $('#jfView-' + v).trigger('click'); }

function runFiles() {
    notesCache = baseNotes();
    installedState = true;
    _filesInfo = info();
    return shaAll(notesCache).then(function () {
        wireFilesMenu(); wireFilesTab(); wireFilesLive();
        paint();
        // ---- A: the list
        ok('A-rows', flRows().length === 6, flRows().length);
        var r3 = flRows().filter(function (r) { return r.id === '3'; })[0];
        ok('A-reply-where', r3 && r3.reply && /Row: k1/.test($('<div>').html(r3.where).text()), r3 && r3.where);
        ok('A-reply-meta', item(3).find('.jf-facts').text() === 'Lee Park · 2026-12-19 · reply on Row: k1' && item(3).find('.jf-by').attr('title') === 'Added in a reply by Lee Park, 2026-12-19 10:00:03', item(3).find('.jf-meta').text() + ' / ' + item(3).find('.jf-by').attr('title'));
        ok('A-you', item(1).find('.jf-facts').text() === 'You · 2026-12-19' && item(1).find('.jf-by').attr('title') === 'Added by you, 2026-12-19 10:00:01', item(1).find('.jf-meta').text() + ' / ' + item(1).find('.jf-by').attr('title'));
        ok('A-priv', item(5).find('.jf-chipline .jf-priv .lock').length === 1 && item(5).find('.jf-priv').text() === 'Private' && /^In a private thread/.test(item(5).find('.jf-priv').attr('title')) && $('#jfLiveList .jf-priv').length === 1, item(5).find('.jf-chipline').html());
        ok('A-count', $('#jfLiveCount').text() === '12 KB in all' && $('#jfView-live .jf-view-n').text() === '6', $('#jfView-live').text() + ' / ' + $('#jfLiveCount').text());
        ok('A-tab', filesTabWanted() === true);
        ok('A-snip', item(6).find('.jf-snip').text() === '“quarterly numbers”' && item(6).find('.jf-snip').attr('title') === 'quarterly numbers', item(6).find('.jf-snip').text());
        ok('A-where-chip', item(2).find('.jf-where .journal-rowref').length === 1 && item(1).find('.jf-where').length === 0);
        // ---- B: sorting
        ok('B-new', names().join('|') === 'gamma.png|Beta.csv|secret.txt|file2.txt|file10.txt|alpha report.pdf', names().join('|'));
        $('#jfSort').val('name').trigger('change');
        ok('B-name', names().join('|') === 'alpha report.pdf|Beta.csv|file2.txt|file10.txt|gamma.png|secret.txt', names().join('|'));
        $('#jfSort').val('size').trigger('change');
        ok('B-size', names().join('|') === 'Beta.csv|alpha report.pdf|gamma.png|file10.txt|file2.txt|secret.txt', names().join('|'));
        $('#jfSort').val('old').trigger('change');
        ok('B-old', names().join('|') === 'alpha report.pdf|file10.txt|file2.txt|secret.txt|Beta.csv|gamma.png', names().join('|'));
        $('#jfSort').val('type').trigger('change');
        ok('B-type', names().join('|') === 'alpha report.pdf|gamma.png|Beta.csv|file2.txt|file10.txt|secret.txt', names().join('|'));
        $('#jfSort').val('new').trigger('change');
        ok('U-all', zipBtn() === 'Download all | All 6 files, 12 KB, as one .zip' && !$('#jfZipBtn').prop('disabled'), zipBtn());
        ok('U-sum-none', $('#jfSelSum').text() === '' && $('.jf-sel-clear').prop('hidden') === true && $('#jfPartsNote').prop('hidden') === true, $('#jfSelSum').text());
        ok('U-sel-on-head-row', $('#jfSelSum').closest('.jf-top').length === 1 && $('#jfLiveList').prevAll('.jf-selline').length === 0 && $('#jfFound').text() === '');   // (frows) in the total's place, beside the tabs
        // ---- C: the filter
        return setFilter('file');
    }).then(function () {
        ok('C-name', names().join('|') === 'file2.txt|file10.txt', names().join('|'));
        ok('C-label', zipBtn() === 'Download these 2 | 2 files, 2.1 KB, as one .zip' && $('#jfFound').text() === '2 of 6', zipBtn() + ' / ' + $('#jfFound').text());
        ok('C-say', $('#jfAnnounce').text() === '2 files match.', $('#jfAnnounce').text());
        return setFilter('k1');
    }).then(function () {
        ok('C-row', names().join('|') === 'file2.txt|file10.txt', names().join('|'));
        return setFilter('kim doe');
    }).then(function () {
        ok('C-person', names().join('|') === 'Beta.csv|file10.txt', names().join('|'));
        return setFilter('QUARTERLY');
    }).then(function () {
        ok('C-text-case', names().join('|') === 'Beta.csv', names().join('|'));
        ok('C-one-shown', zipBtn() === 'Download | One file, 4.9 KB, as one .zip' && $('#jfFound').text() === '1 of 6', zipBtn() + ' / ' + $('#jfFound').text());
        return setFilter('zzz');
    }).then(function () {
        ok('C-none', $('#jfLiveList .jf-empty').text() === 'No files match “zzz”.' && $('#jfZipBtn').prop('disabled') && zipBtn() === 'Download | ' && $('#jfFound').text() === '0 of 6', $('#jfLiveList').text() + ' / ' + zipBtn());
        return setFilter('');
    }).then(function () {
        ok('C-cleared', names().length === 6 && $('#jfAnnounce').text() === '' && $('#jfFound').text() === '', $('#jfAnnounce').text());
        // ---- D: picking
        item(1).find('.jf-pick').prop('checked', true).trigger('change');
        ok('D-pick', _fl.sel['1'] === true && item(1).hasClass('is-picked'), JSON.stringify(_fl.sel));
        ok('D-label', zipBtn() === 'Download 1 selected | One file, 2.9 KB, as one .zip', zipBtn());
        ok('D-sum', $('#jfSelSum').text() === '1 selected · 2.9 KB' && $('.jf-sel-clear').prop('hidden') === false && $('#jfLiveCount').prop('hidden') === true, $('#jfSelSum').text());
        return setFilter('file');
    }).then(function () {
        ok('D-sel-beats-filter', $('#jfZipBtn').text() === 'Download 1 selected', $('#jfZipBtn').text());
        $('#jfPickAll').prop('checked', true).trigger('change');
        ok('D-pickall-shown', Object.keys(_fl.sel).sort().join(',') === '1,2,3' && $('#jfPickAll').prop('checked'), Object.keys(_fl.sel).join(','));
        item(3).find('.jf-pick').prop('checked', false).trigger('change');
        ok('D-indeterminate', $('#jfPickAll')[0].indeterminate === true && $('#jfPickAll').prop('checked') === false);
        return setFilter('');
    }).then(function () {
        ok('D-kept-across-filter', item(1).hasClass('is-picked') && item(2).find('.jf-pick').prop('checked') && !item(3).find('.jf-pick').prop('checked'));
        $('.jf-sel-clear').trigger('click');
        ok('D-clear', Object.keys(_fl.sel).length === 0 && $('#jfLiveList .is-picked').length === 0 && document.activeElement === $('#jfZipBtn')[0] && $('#jfLiveCount').prop('hidden') === false);
        item(2).find('.jf-pick').prop('checked', true).trigger('change');
        notesCache = notesCache.filter(function (n) { return n.ID !== '2' && n.ID !== '3'; });   // its note deleted elsewhere
        paint();
        ok('D-prune', !_fl.sel['2'] && zipBtn() === 'Download all | All 4 files, 10 KB, as one .zip', JSON.stringify(_fl.sel) + ' ' + zipBtn());
        notesCache = baseNotes();
        return shaAll(notesCache);
    }).then(function () {
        paint();
        // ---- E: holds on the list (administrators)
        ok('E-held', item(7).find('.jf-hold-line').text() === 'held by you since 2026-12-19: audit' && item(7).find('.jf-held-tag').text() === 'On hold' && item(7).find('.jf-held-tag').attr('title') === 'On hold since 2026-12-19 11:00:00, by you: audit'
            && item(7).find('.jf-file-release').length === 1 && item(7).find('.jf-file-hold').length === 0, item(7).find('.jf-hold-line').text() + ' / ' + item(7).find('.jf-held-tag').attr('title'));
        ok('E-hold-btn', item(1).find('.jf-file-hold').length === 1 && item(1).hasClass('is-held') === false);
        _filesInfo.held['106'] = 'r';
        paint();
        ok('E-report-hold', item(6).find('.jf-held-tag').attr('title') === 'By the report\'s hold' && !item(6).find('.jf-hold-line').length && item(6).find('.jf-file-release, .jf-file-hold').length === 0, item(6).find('.jf-chipline').html());
        var keep = _filesInfo.hold;
        _filesInfo.hold = null;   // not an administrator
        paint();
        ok('E-not-admin', $('#jfLiveList .jf-file-hold, #jfLiveList .jf-file-release, #jfLiveList .jf-hold-line').length === 0 && $('#jfHoldWrap').html() === '' && $('#jfHoldTop').html() === '');
        _filesInfo.hold = keep;
        paint();
        ok('E-holdbox', $('#jfHoldWrap .jf-holdbox').length === 1 && $('#jfHoldTop').html() === '' && $('#jfHoldWrap').prev()[0] === $('#jfSetWrap')[0] && $('#jfSetWrap').prev()[0] === $('#jfDelWrap')[0], $('#jfHoldWrap').text().slice(0, 80));
        item(1).find('.jf-file-hold').trigger('click');
        ok('E-hold-form', item(1).find('.jf-file-holdform .jf-file-reason').length === 1 && document.activeElement === item(1).find('.jf-file-reason')[0]);
        // ---- F: one zip
        item(1).find('.jf-pick').prop('checked', true).trigger('change');
        item(6).find('.jf-pick').prop('checked', true).trigger('change');
        T.fetches = []; T.saves = [];
        $('#jfZipBtn').trigger('click');
        ok('F-busy', $('#jfZipBtn').prop('disabled') && $('#jfZipBtn').text() === 'Downloading…' && $('#jfLiveList .jf-pick:disabled').length === 6);
        return until(function () { return T.saves.length === 1 && !_fl.busy; });
    }).then(function (done) {
        var b = T.fetches[0] || {};
        ok('F-saved', done && T.saves[0].name === 'rpt1 files.zip' && T.saves[0].size === zipFor([6, 1]).length, JSON.stringify(T.saves));
        ok('F-body', b.action === 'files_zip' && b.report_id === 'rpt1' && JSON.stringify(b.note_ids) === '[6,1]' && !('part' in b), JSON.stringify(b));
        ok('F-said', $('#jfZipLine').attr('data-kind') === 'success' && /Saved “rpt1 files.zip”: 2 files, 7.8 KB, every one matching its SHA-256 checksum\./.test(zipText()), zipText());
        ok('F-again', $('#jfZipBtn').text() === 'Download 2 selected' && !$('#jfZipBtn').prop('disabled') && _fl.plan === null, $('#jfZipBtn').text());
        ok('F-say', /Saved/.test($('#jfAnnounce').text()));
        // ---- G: parts
        $('.jf-sel-clear').trigger('click');
        _filesInfo.zip.max_files = 2;
        paint();
        ok('G-label', zipBtn() === 'Download all | All 6 files, 12 KB, as 3 zips, one after the other', zipBtn());
        ok('G-sum', $('#jfPartsNote').text() === 'A zip takes at most 100.0 MB or 2 files: more come as several zips, each downloaded with its own click.' && !$('#jfPartsNote').prop('hidden') && $('#jfSelSum').text() === '', $('#jfPartsNote').text());
        T.fetches = []; T.saves = [];
        $('#jfZipBtn').trigger('click');
        return until(function () { return T.saves.length === 1 && !_fl.busy; });
    }).then(function () {
        ok('G-part1', T.fetches[0].part === '1/3' && JSON.stringify(T.fetches[0].note_ids) === '[7,6]', JSON.stringify(T.fetches[0]));
        ok('G-next-label', $('#jfZipBtn').text() === 'Download part 2 of 3', $('#jfZipBtn').text());
        ok('G-next-said', /Download part 2 of 3 next\./.test(zipText()) && $('#jfZipLine .jf-zip-drop').length === 1, zipText());
        $('#jfZipBtn').trigger('click');
        return until(function () { return T.saves.length === 2 && !_fl.busy; });
    }).then(function () {
        ok('G-part2', T.fetches[1].part === '2/3' && JSON.stringify(T.fetches[1].note_ids) === '[5,3]', JSON.stringify(T.fetches[1]));
        $('#jfZipBtn').trigger('click');
        return until(function () { return T.saves.length === 3 && !_fl.busy; });
    }).then(function () {
        ok('G-part3', T.fetches[2].part === '3/3' && JSON.stringify(T.fetches[2].note_ids) === '[2,1]', JSON.stringify(T.fetches[2]));
        ok('G-all-said', /All 3 parts are saved\./.test(zipText()) && $('#jfZipLine .jf-zip-drop').length === 0, zipText());
        ok('G-done', _fl.plan === null && $('#jfZipBtn').text() === 'Download all', $('#jfZipBtn').text());
        $('#jfZipBtn').trigger('click');
        return until(function () { return T.saves.length === 4 && !_fl.busy; });
    }).then(function () {
        $('#jfZipLine .jf-zip-drop').trigger('click');
        ok('G-start-over', _fl.plan === null && $('#jfZipLine').prop('hidden') && $('#jfZipBtn').text() === 'Download all' && document.activeElement === $('#jfZipBtn')[0], $('#jfZipBtn').text());
        $('#jfZipBtn').trigger('click');
        return until(function () { return T.saves.length === 5 && !_fl.busy; });
    }).then(function () {
        item(1).find('.jf-pick').prop('checked', true).trigger('change');
        ok('G-pick-drops-plan', _fl.plan === null && $('#jfZipBtn').text() === 'Download 1 selected' && $('#jfPartsNote').prop('hidden') === false, $('#jfZipBtn').text());   // stays put
        $('.jf-sel-clear').trigger('click');
        _filesInfo.zip.max_files = 500;
        paint();
        // ---- H: Cancel while it comes
        var z = zipFor([7, 6, 5, 3, 2, 1]);
        T.reply = function (body, opts) {
            var sent = false;
            var st = new ReadableStream({
                pull: function (c) {
                    if (!sent) { sent = true; c.enqueue(z.subarray(0, 100)); return; }
                    return new Promise(function (res, rej) { opts.signal.addEventListener('abort', function () { c.error(new DOMException('The user aborted a request.', 'AbortError')); res(); }); });
                }
            });
            return Promise.resolve(new Response(st, { status: 200, headers: { 'Content-Type': 'application/zip', 'X-Penumbra-Zip-Bytes': String(z.length) } }));
        };
        T.saves = [];
        $('#jfZipBtn')[0].focus();
        $('#jfZipBtn').trigger('click');
        return until(function () { return $('#jfZipLine .jf-bar').length && $('#jfZipLine .jf-zip-cancel').length && /of/.test(zipText()); });
    }).then(function (seen) {
        ok('H-progress', seen && /Downloading 6 files: 100 B of 13 KB \(0%\)…/.test(zipText()), zipText());
        ok('O-focus-cancel', document.activeElement === $('#jfZipLine .jf-zip-cancel')[0], document.activeElement && document.activeElement.className);
        $('#jfZipLine .jf-zip-cancel').trigger('click');
        return until(function () { return !_fl.busy; });
    }).then(function () {
        ok('H-cancelled', $('#jfZipLine').attr('data-kind') === 'warn' && zipText() === 'Download cancelled: nothing was saved.' && T.saves.length === 0, zipText());
        ok('H-again', !$('#jfZipBtn').prop('disabled') && $('#jfZipBtn').text() === 'Download all', $('#jfZipBtn').text());
        ok('O-focus-back', document.activeElement === $('#jfZipBtn')[0], document.activeElement && (document.activeElement.id || document.activeElement.tagName));
        // ---- I: refusals
        T.reply = function () { return Promise.resolve(new Response(JSON.stringify({ status: 'error', code: 'changed', message: 'One of the files is no longer on a note you can see.' }), { status: 409, headers: { 'Content-Type': 'application/json' } })); };
        T.loads = 0;
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && T.loads === 1; });
    }).then(function () {
        ok('I-changed', $('#jfZipLine').attr('data-kind') === 'warn' && zipText() === 'One of the files is no longer on a note you can see.' && T.loads === 1 && _fl.plan === null, zipText() + ' loads=' + T.loads);
        T.reply = function () { return Promise.resolve(new Response(JSON.stringify({ status: 'error', code: 'too_big', message: 'A zip takes at most 100 MB.' }), { status: 413, headers: { 'Content-Type': 'application/json' } })); };
        T.loads = 0;
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && T.loads === 1; });
    }).then(function () {
        ok('I-too-big', $('#jfZipLine').attr('data-kind') === 'warn' && T.loads === 1, zipText());
        T.reply = function () { return Promise.resolve(new Response('{"status":"error","message":"The zip could not be made."}', { status: 500, headers: { 'Content-Type': 'application/json' } })); };
        T.loads = 0;
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /could not be made/.test(zipText()); });
    }).then(function () {
        ok('I-error', $('#jfZipLine').attr('data-kind') === 'error' && T.loads === 0, zipText());
        T.reply = function () { return Promise.resolve(new Response('<html>Server Error</html>', { status: 500, headers: { 'Content-Type': 'text/html' } })); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /HTTP 500/.test(zipText()); });
    }).then(function (seen) {
        ok('I-html', seen, zipText());
        T.reply = function () { return Promise.reject(new TypeError('Failed to fetch')); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /connection failed/.test(zipText()); });
    }).then(function (seen) {
        ok('I-network', seen && $('#jfZipLine').attr('data-kind') === 'error', zipText());
        // ---- J/K/L: a zip that is not right is never saved
        T.saves = [];
        T.reply = function (body) { return Promise.resolve(zipResponse(zipFor(body.note_ids, 3))); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /damaged/.test(zipText()); });
    }).then(function (seen) {
        ok('J-damaged', seen && T.saves.length === 0 && /“f3\.bin” does not match its SHA-256 checksum/.test(zipText()), zipText());
        T.reply = function (body) { var z = zipFor(body.note_ids); return Promise.resolve(zipResponse(z, z.length + 100)); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /stopped short/.test(zipText()); });
    }).then(function (seen) {
        ok('K-short', seen && T.saves.length === 0 && /\(13,\d{3} B of 13,\d{3} B\)/.test(zipText()), zipText());
        T.reply = function (body) { var z = zipFor(body.note_ids); return Promise.resolve(zipResponse(z, z.length - 100)); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /longer/.test(zipText()); });
    }).then(function (seen) {
        ok('L-long', seen && T.saves.length === 0, zipText());
        T.reply = function (body) { return Promise.resolve(zipResponse(zipFor(body.note_ids.slice(1)))); };   // a file left out
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /not right/.test(zipText()); });
    }).then(function (seen) {
        ok('L-missing-entry', seen && T.saves.length === 0, zipText());
        // ---- M: signed out
        T.expired = 0;
        T.reply = function () { return Promise.resolve({ type: 'opaqueredirect', ok: false, status: 0, headers: new Headers() }); };
        $('#jfZipBtn').trigger('click');
        return until(function () { return !_fl.busy && /expired/.test(zipText()); });
    }).then(function (seen) {
        ok('M-expired', seen && T.expired === 1, zipText());
    }).then(runReset);
}
// ---- N: the panel closed and opened again while a zip comes: it is still saved (it was asked for), the new panel says nothing
function runReset() {
    T.saves = [];
    var go = null;
    T.reply = function (body) { return new Promise(function (res) { go = function () { res(zipResponse(zipFor(body.note_ids))); }; }); };
    $('#jfZipBtn').trigger('click');
    return until(function () { return !!go; }).then(function () {
        var was = _fl;
        _fl = flFresh();   // resetPanel
        $('#journalFilesBody').empty();
        paint();           // opened again
        go();
        return until(function () { return T.saves.length === 1 && !was.busy; }).then(function (saved) {
            ok('N-saved', saved, JSON.stringify(T.saves));
            ok('N-quiet', $('#jfZipLine').prop('hidden') === true && !_fl.busy && $('#jfZipBtn').text() === 'Download all', $('#jfZipLine').text() + ' / ' + $('#jfZipBtn').text());
            ok('N-old-state', was.plan === null && was.busy === null);
        });
    }).then(runHistory);
}
function runHistory() {
    T.ajax = [];
    item(2).find('.jf-hist-btn').trigger('click');
    ok('P-loading', item(2).find('.jf-hist').text() === 'Loading its history…' && item(2).find('.jf-hist-btn').attr('aria-expanded') === 'true', item(2).find('.jf-hist').text());
    return until(function () { return /Added by/.test(item(2).find('.jf-hist').text()); }).then(function () {
        var h = item(2).find('.jf-hist'), t = h.text(), lis = texts('#jfLiveList .jf-file[data-note-id="2"] .jf-ev .jf-ev-what');
        ok('P-url', /action=file_history&report_id=rpt1&note_id=2$/.test(T.ajax[0]), T.ajax[0]);
        ok('P-events', lis.join('|') === "Put on hold by you: <b>x</b>|A zip downloaded by you stopped at this file: it did not match its SHA-256 checksum|Refused to Lee Park: no access to the report|Downloaded by you in a zip of 2 files, 2.0 KB|Added by Kim Doe", lis.join('|'));
        ok('P-escaped', h.find('.jf-reason-text').length === 1 && h.find('b').length === 0);
        ok('P-sha', /SHA-256 abababababab…/.test(h.find('.jf-hist-sha').text()), h.find('.jf-hist-sha').text());
        ok('P-old-note', /recorded since December 18, 2026/.test(t), t.slice(-80));
        // the notes read again: an open history is read again too
        T.ajax = [];
        notesCache = notesCache.slice();
        paint();
        return until(function () { return T.ajax.length === 1; });
    }).then(function (again) {
        ok('P-reload', again && /note_id=2$/.test(T.ajax[0]) && item(2).find('.jf-hist').length === 1, T.ajax.join(' '));
        return until(function () { return /Added by/.test(item(2).find('.jf-hist').text()); });
    }).then(function () {
        item(2).find('.jf-hist-btn').trigger('click');
        ok('P-close', item(2).find('.jf-hist').length === 0 && item(2).find('.jf-hist-btn').attr('aria-expanded') === 'false');
        T.histReply = { status: 'error', message: 'Only administrators and the report\'s owner and editors see a file\'s history.' };
        item(1).find('.jf-hist-btn').trigger('click');
        return until(function () { return item(1).find('.jf-hist .jf-err').length === 1; });
    }).then(function (seen) {
        ok('P-refused', seen && /Only administrators/.test(item(1).find('.jf-hist').text()), item(1).find('.jf-hist').text());
        T.histReply = null;
        item(1).find('.jf-hist-btn').trigger('click');
        _filesInfo.history = false;
        paint();
        ok('P-no-button', $('#jfLiveList .jf-hist-btn').length === 0);
        _filesInfo.history = true;
        paint();
        // ---- Q: Show note
        $('#journalNotesList').html('<div class="journal-note" data-note-id="1"></div>');
        T.leftOut = '<div class="journal-note" data-note-id="3"><a class="journal-attach-chip" href="#">file2.txt</a></div>';   // the filter leaves it out
        T.tabs = []; T.filters = [];
        item(3).find('.jf-actions > .jf-show-note').trigger('click');
        var c = $('#journalNotesList .journal-note[data-note-id="3"]');
        ok('Q-show', T.tabs[0] === 'notes' && T.filters[0] === '' && c.length === 1 && c.hasClass('jf-flash') && document.activeElement === c.find('.journal-attach-chip')[0], JSON.stringify(T));
        return wait(2100).then(function () {
            ok('Q-flash-ends', !c.hasClass('jf-flash'));
            T.statuses = [];
            item(6).find('.jf-menu .jf-show-note').trigger('click');   // (frows) the menu's own, for a phone
            ok('Q-gone', T.statuses.length === 1 && T.statuses[0][0] === 'warn' && /not in the list/.test(T.statuses[0][1]), JSON.stringify(T.statuses));
        });
    }).then(runPagesAndTab);
}
function runPagesAndTab() {
    // ---- R: a long list comes a hundred at a time
    var many = [];
    for (var i = 1; i <= 150; i++) many.push(withFile(note(1000 + i, { CREATED_AT: '2026-12-01 10:' + ('0' + Math.floor(i / 60)).slice(-2) + ':' + ('0' + (i % 60)).slice(-2) }), 'many' + i + '.txt', 10, 'text/plain', 5000 + i));
    notesCache = many;
    _fl = flFresh();
    paint();
    ok('R-first', $('#jfLiveList .jf-file').length === 100 && /Show 50 more/.test($('#jfLiveMore').text()) && /100 of 150 shown/.test($('#jfLiveMore').text()), $('#jfLiveMore').text());
    ok('R-all-label', zipBtn() === 'Download all | All 150 files, 1.5 KB, as one .zip', zipBtn());
    $('#jfLiveMore .jf-show-more').trigger('click');
    ok('R-more', $('#jfLiveList .jf-file').length === 150 && $('#jfLiveMore').html() === '', $('#jfLiveMore').text());
    $('#jfPickAll').prop('checked', true).trigger('change');
    ok('R-pickall-all', Object.keys(_fl.sel).length === 150 && $('#jfZipBtn').text() === 'Download 150 selected', $('#jfZipBtn').text());
    // ---- S: none, one
    notesCache = [note(1), note(2)];
    _fl = flFresh();
    _filesInfo = info({ hold: null, held: {} });
    _filesInfo.hold = null;
    paint();
    ok('S-none', $('#jfLiveList .jf-empty').text() === 'No files here yet. Use Add files, or drag some here.' && $('#jfFilter').closest('.jf-toolbar').css('display') === 'none' && $('#jfLiveCount').text() === '' && $('#jfView-live .jf-view-n').text() === '', $('#jfLiveList').text());
    // (2026-12-26, addfiles) the tab is there without files too: the first one is added on it. Not where the journal's tables are missing
    var is0 = installedState; installedState = false; var tw0 = filesTabWanted(); installedState = is0;
    ok('S-tab-always', filesTabWanted() === true && tw0 === false);
    notesCache = [withFile(note(9), 'only.txt', 10, 'text/plain', 9)];
    paint();
    ok('S-one', zipBtn() === 'Download | One file, 10 B, as one .zip' && !$('#jfZipBtn').prop('disabled') && $('#jfLiveCount').text() === '10 B in all' && $('#jfView-live .jf-view-n').text() === '1', zipBtn() + ' / ' + $('#jfLiveCount').text());
    ok('S-tab-wanted', filesTabWanted() === true);
    installedState = false;
    ok('S-no-tables', filesTabWanted() === false);
    installedState = true;
    // ---- T: the tab: drawn once, Deleted files below
    $('#jfFilter').val('keep me');
    var node = $('#jfFilter')[0];
    _filesInfo = info({ deleted: 2 });
    _filesData = null;
    paint();
    ok('T-once', $('#jfFilter')[0] === node && $('#jfFilter').val() === 'keep me');
    ok('T-del-loading', /Loading the deleted files/.test($('#jfDelWrap').text()) && $('#jfView-del .jf-view-n').text() === '2', $('#jfDelWrap').text().slice(0, 120));
    ok('T-holdbox-info', $('#jfHoldWrap .jf-holdbox').length === 1);
    _filesData = { ready: true, kept_days: 30, can_hold: true, hold: { report: { at: '2026-12-19 08:00:00', by: 'me', reason: 'records request' }, files: 6, held: 6, deleted: 2 },
        data: [{ file_id: 201, name: 'old.txt', size: 10, can_download: true, can_restore: true, deleted_by: 'kim', deleted_at: '2026-12-18 10:00:00', kept_until: '2027-01-17', note: { text: 'gone', author: 'kim', reply: false } },
               { file_id: 202, private: true, size: 20, held: true, hold: { at: '2026-12-19 08:00:00', by: 'me', report: true }, deleted_at: '2026-12-18 11:00:00' }] };
    paint();
    ok('T-del-list', $('#jfDelWrap .jf-item').length === 2 && $('#jfDelWrap .jf-item[data-file-id="201"] .jf-hist-btn').length === 1, $('#jfDelWrap').text().slice(0, 160));
    ok('T-del-private', $('#jfDelWrap .jf-item[data-file-id="202"] .jf-hist-btn').length === 0);
    ok('T-holdbox-data', $('#jfHoldTop .jf-holdline-t').text() === 'This report\'s files, since 2026-12-19, by you: records request' && $('#jfHoldTop .jf-hold-go').length === 1 && !$('#jfHoldTop').prop('hidden')
        && $('#jfHoldWrap .jf-report-release').length === 1 && /records request/.test($('#jfHoldWrap').text()) && $('#jfHoldTop').next('.jf-top').length === 1, $('#jfHoldTop').text().slice(0, 100));   // (frows) one line over the tabs, the whole in its own
    T.ajax = [];
    $('#jfDelWrap .jf-item[data-file-id="201"] .jf-hist-btn').trigger('click');
    return until(function () { return /Added by/.test($('#jfDelWrap .jf-item[data-file-id="201"] .jf-hist').text()); }).then(function (seen) {
        ok('T-del-hist', seen && /file_id=201$/.test(T.ajax[0]), T.ajax.join(' '));
        T.ajax = [];
        _filesData = $.extend({}, _filesData);   // (2026-12-23, fsweep) another answer: the same one drawn again asks for nothing (FS-hist-once)
        paint();   // Deleted files drawn again: its open history with it
        return until(function () { return T.ajax.length === 1 && /Added by/.test($('#jfDelWrap .jf-item[data-file-id="201"] .jf-hist').text()); });
    }).then(function (seen) {
        ok('T-del-hist-redrawn', seen && $('#jfDelWrap .jf-item[data-file-id="201"] .jf-hist-btn').attr('aria-expanded') === 'true', T.ajax.join(' '));
        _filesInfo = info({ deleted: 0 }); _filesData = null;
        paint();
        ok('T-del-none', /No deleted files\./.test($('#jfDelWrap').text()) && $('#jfView-del .jf-view-n').text() === '' && !$('#jfView-del').prop('hidden'), $('#jfDelWrap').text().slice(0, 80));
        _filesInfo = null;
        paint();
        ok('T-no-store', $('#jfDelWrap').html() === '' && $('#jfHoldWrap').html() === '' && $('#jfHoldTop').html() === '' && $('.jf-view').map(function () { return this.hidden ? 0 : 1; }).get().join('') === '1000', $('.jf-view:not([hidden])').text());
    });
}
// ---- FS (2026-12-23, fsweep): what the journal file storage sweep found on this tab
// a zip with its CRC-32s, as the server makes it: files = [[name, bytes]...]; spoil: a byte changed on the way
function crcOf(b) { var c = -1, i, k; for (i = 0; i < b.length; i++) { c ^= b[i]; for (k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; } return (c ^ -1) >>> 0; }
function fsZip(files, spoil) {
    var ents = [{ name: '_index.csv', data: enc.encode('File,Note\r\n') }].concat(files.map(function (f) { return { name: f[0], data: f[1] }; }));
    var z = mkzip(ents), dv = new DataView(z.buffer), off = 0, cd = dv.getUint32(z.length - 6, true), ends = [];
    ents.forEach(function (e, i) {
        dv.setUint32(off + 14, crcOf(e.data), true); dv.setUint32(cd + 16, crcOf(e.data), true);
        cd += 46 + enc.encode(e.name).length;
        off += 30 + enc.encode(e.name).length + e.data.length;
        if (spoil === i) z[off - 1] ^= 1;
        ends.push(off);
    });
    return { z: z, ends: ends };   // ends[i]: where entry i stops
}
function fsStream(chunks, err) { return new ReadableStream({ pull: function (c) { if (chunks.length) c.enqueue(chunks.shift()); else if (err) c.error(err); else c.close(); } }); }
function fsZipSays(reply) { T.reply = reply; T.saves = []; T.loads = 0; $('#jfZipBtn').trigger('click'); return until(function () { return !_fl.busy; }).then(function () { return wait(5); }).then(zipText); }
function runFsweep() {
    var was$ = $.ajax, asked = [], answer = null;   // answer(q): {ok} or {fail, st, json}, given at once
    $.ajax = function (o) {
        var d = $.Deferred(), r;
        asked.push(o); r = answer ? answer(o) : { ok: { status: 'success' } };
        if (r.fail !== undefined) d.reject({ status: r.fail, statusText: r.st || 'error', responseJSON: r.json, responseText: JSON.stringify(r.json || {}) }, r.st || 'error'); else if (!r.wait) d.resolve(r.ok);
        return d.promise();
    };
    notesCache = baseNotes(); installedState = true; _filesInfo = info(); _filesInfo.held = {}; _filesData = null; _fl = flFresh();
    var gone = { status: 'success', ready: true, kept_days: 30, can_hold: false, data: [] };
    var N = 'one.pdf|two.pdf|three.pdf'.split('|');
    return shaAll(notesCache).then(function () {
        paint();
        // ---- a zip whose files are not the ones listed any more, or did not come whole
        notesCache = notesCache.slice(0, 3); notesCache.forEach(function (n, i) { n.ATTACH_NAME = N[i]; });
        paint();   // newest first: 3, 2, 1
        T.fetches = [];
        return fsZipSays(null);
    }).then(function (t) {
        ok('FS-zip-file-ids', JSON.stringify(T.fetches[0].note_ids) === '[3,2,1]' && JSON.stringify(T.fetches[0].file_ids) === '[103,102,101]' && T.saves.length === 1, JSON.stringify(T.fetches[0]));
        return fsZipSays(function () { return Promise.resolve(zipResponse(fsZip([[N[2], DATA['3']], [N[1], new Uint8Array(700)], [N[0], DATA['1']]]).z)); });
    }).then(function (t) {
        ok('FS-zip-new-version', /^The zip was not saved: “two\.pdf” has a new version since this list was read\./.test(t) && !/damaged/.test(t) && $('#jfZipLine').attr('data-kind') === 'warn' && !T.saves.length && T.loads === 1 && _fl.plan === null, t + ' loads=' + T.loads);
        var same = DATA['2'].slice(); same[9] ^= 255;
        return fsZipSays(function () { return Promise.resolve(zipResponse(fsZip([[N[2], DATA['3']], [N[1], same], [N[0], DATA['1']]]).z)); });
    }).then(function (t) {
        ok('FS-zip-new-version-same-size', /“two\.pdf” has a new version/.test(t) && !T.saves.length && T.loads === 1, t + ' loads=' + T.loads);
        return fsZipSays(function () { return Promise.resolve(zipResponse(fsZip([[N[2], DATA['3']], [N[1], DATA['2']], [N[0], DATA['1']]], 2).z)); });
    }).then(function (t) {
        ok('FS-zip-damaged', /damaged: “two\.pdf” does not match its SHA-256 checksum/.test(t) && !/new version/.test(t) && $('#jfZipLine').attr('data-kind') === 'error' && !T.saves.length && T.loads === 1, t + ' loads=' + T.loads);
        // the server ends a zip behind the last file that read right: the next one is named
        var f = fsZip([[N[2], DATA['3']], [N[1], DATA['2']], [N[0], DATA['1']]]);
        return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[1]), f.z.length)); }).then(function (t1) {
            ok('FS-zip-stop-names-the-file', /stopped short \([^)]+ of [^)]+\) at “two\.pdf”/.test(t1) && /not even the files before it/.test(t1) && /download them without it/.test(t1) && !T.saves.length, t1);
            return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[0]), f.z.length)); });
        }).then(function (t2) {
            ok('FS-zip-stop-at-the-first', /at “three\.pdf”/.test(t2), t2);
            return fsZipSays(function () { return Promise.resolve(new Response(fsStream([f.z.slice(0, 500), f.z.slice(500, f.ends[2])], new TypeError('network error')), { status: 200, headers: { 'Content-Type': 'application/zip', 'X-Penumbra-Zip-Bytes': String(f.z.length) } })); });
        }).then(function (t3) {
            ok('FS-zip-stop-as-the-browser-tells-it', /stopped short/.test(t3) && /at “one\.pdf”/.test(t3), t3);
            return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[1] + 100), f.z.length)); });
        }).then(function (t4) {
            ok('FS-zip-stop-inside-a-file', /stopped short \([^)]+\): a file did not read right on the server, or the connection dropped\./.test(t4) && !/“/.test(t4), t4);
        });
    }).then(function () {
        return fsZipSays(function () { return Promise.resolve(new Response(JSON.stringify({ status: 'error', message: '“Network fetch plan.docx” could not be read.' }), { status: 500, headers: { 'Content-Type': 'application/json' } })); });
    }).then(function (t) {
        ok('FS-zip-words-by-the-kind-of-error', t === '“Network fetch plan.docx” could not be read.', t);
        _fl.q = 'two.pdf'; paint();
        ok('FS-zip-one-shown', $('#jfZipBtn').text() === 'Download', $('#jfZipBtn').text());
        // a zip of that one file which stops short: no words of other files
        var f = fsZip([[N[1], DATA['2']]]);
        return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[0]), f.z.length)); }).then(function (t1) {
            ok('FS-zip-stop-of-one-file', / at “two\.pdf”: most likely that file did not read right on the server\. It was not saved\. Try again; if it stops there again, tell the Penumbra team\.$/.test(t1), t1);
            return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[0] + 100), f.z.length)); });
        });
    }).then(function (t) {
        ok('FS-zip-stop-inside-one-file', /: the file did not read right on the server, or the connection dropped\. Nothing was saved\. Try again; if it stops again, download the file by its name in the list\.$/.test(t), t);
        _fl.q = '';
        // ---- the parts of a zip: kept while the files to download stay the same, said when they do not
        _filesInfo.zip.max_files = 1; paint();
        return fsZipSays(null);
    }).then(function (t) {
        $('#jfSort').val('name').trigger('change');
        ok('FS-parts-kept-over-a-sort', !!_fl.plan && _fl.plan.next === 1 && $('#jfZipBtn').text() === 'Download part 2 of 3' && /Download part 2 of 3 next/.test(zipText()), $('#jfZipBtn').text() + ' / ' + zipText());
        paint();
        ok('FS-parts-kept-over-a-redraw', $('#jfZipBtn').text() === 'Download part 2 of 3', $('#jfZipBtn').text());
        T.reply = function (b, opts) { return new Promise(function (res, rej) { opts.signal.addEventListener('abort', function () { rej(new DOMException('aborted', 'AbortError')); }); }); };
        $('#jfZipBtn').trigger('click');
        return wait(20).then(function () { $('#jfZipLine .jf-zip-cancel').trigger('click'); return until(function () { return !_fl.busy; }); });
    }).then(function () {
        var f = fsZip([[N[1], DATA['2']]]), said = [zipText(), $('#jfZipBtn').text()];
        return fsZipSays(function () { return Promise.resolve(zipResponse(f.z.slice(0, f.ends[0]), f.z.length)); }).then(function (t) {
            ok('FS-zip-stop-of-a-part-of-one-file', / at “two\.pdf”: .* It was not saved\. Try again; if it stops there again, tick the other files and download them without it, and tell the Penumbra team\.$/.test(t), t);
            return said;
        });
    }).then(function (was) {
        ok('FS-part-cancelled', was[0] === 'Download of part 2 of 3 cancelled: that part was not saved.' && was[1] === 'Download part 2 of 3', was.join(' / '));
        item(1).find('.jf-pick').prop('checked', true).trigger('change');
        ok('FS-parts-start-again-said', _fl.plan === null && zipText() === 'Part 1 of 3 was saved. The files to download have changed, so the parts start again.' && $('#jfZipLine .jf-zip-drop').length === 0, zipText());
        $('.jf-sel-clear').trigger('click'); _filesInfo.zip.max_files = 500; $('#jfSort').val('new').trigger('change'); paint();
        // ---- the hold form keeps what is typed, and the caret, while the list is drawn again; a refusal keeps it too
        item(2).find('.jf-file-hold').trigger('click');
        var el = item(2).find('.jf-file-reason')[0];
        el.value = 'Audit "A" <2026>'; el.dispatchEvent(new Event('input', { bubbles: true })); el.focus(); el.setSelectionRange(2, 5);
        paint();
        var now = item(2).find('.jf-file-reason')[0];
        ok('FS-hold-text-kept', now && now !== el && now.value === 'Audit "A" <2026>' && document.activeElement === now && now.selectionStart === 2 && now.selectionEnd === 5, now ? now.value + ' ' + now.selectionStart + ' ' + (document.activeElement === now) : 'the form is gone');
        ok('FS-hold-text-one-form', $('#jfLiveList .jf-file-holdform').length === 1 && item(2).find('.jf-file-hold').length === 1, $('#jfLiveList .jf-file-holdform').length);
        T.loads = 0; T.statuses = [];
        answer = function () { return { fail: 409, json: { status: 'error', code: 'changed', message: 'x' } }; };
        item(2).find('.jf-file-hold-go').trigger('click');
        paint();
        ok('FS-hold-refused-text-kept', T.loads === 1 && item(2).find('.jf-file-reason').val() === 'Audit "A" <2026>' && !item(2).find('.jf-file-hold-go').prop('disabled'), 'loads=' + T.loads + ' ' + item(2).find('.jf-file-reason').val());
        answer = null;
        item(2).find('.jf-file-hold-go').trigger('click');
        var last = (asked[asked.length - 1] || {}).data || '{}';
        ok('FS-hold-sent', JSON.parse(last).reason === 'Audit "A" <2026>' && Object.keys(_fl.holds || {}).length === 0, last);
        paint();
        ok('FS-hold-form-gone-after', $('#jfLiveList .jf-file-holdform').length === 0);
        // ---- the hold box: a file in a private thread nobody here can see; none yet; releasing one file under the report's hold
        _filesInfo.hold = { report: { at: '2026-12-19 08:00:00', by: 'me', reason: 'r' }, files: 4, held: 4, deleted: 0, unseen: 1 }; paint();
        ok('FS-holdbox-unseen', /All 4 files are on hold, 1 of them in a private thread you cannot see/.test($('#jfHoldWrap .jf-counts').text()), $('#jfHoldWrap .jf-counts').text());
        _filesInfo.hold.unseen = 2; paint();
        ok('FS-holdbox-unseen-more', /, 2 of them in private threads you cannot see/.test($('#jfHoldWrap .jf-counts').text()), $('#jfHoldWrap .jf-counts').text());
        _filesInfo.hold.unseen = 0; paint();
        ok('FS-holdbox-none-unseen', /All 4 files are on hold/.test($('#jfHoldWrap .jf-counts').text()) && !/private/.test($('#jfHoldWrap .jf-counts').text()), $('#jfHoldWrap .jf-counts').text());
        _filesInfo.hold = { report: { at: '2026-12-19 08:00:00', by: 'me', reason: 'r' }, files: 0, held: 0, deleted: 0, unseen: 0 }; paint();
        ok('FS-holdbox-no-files', /^No files yet: files added are held/.test($('#jfHoldWrap .jf-counts').text()), $('#jfHoldWrap .jf-counts').text());
        _filesInfo.hold = { report: null, files: 3, held: 1, deleted: 0 }; _filesInfo.held = { '101': { at: '2026-12-19 11:00:00', by: 'me', reason: 'audit' } }; paint();
        var q = [], wc = window.confirm; window.confirm = function (x) { q.push(x); return false; };
        item(1).find('.jf-file-release').trigger('click');
        _filesInfo.hold.report = { at: '2026-12-19 08:00:00', by: 'me', reason: 'r' };
        item(1).find('.jf-file-release').trigger('click');
        window.confirm = wc;
        ok('FS-release-under-a-report-hold', q.length === 2 && !/report's own hold/.test(q[0]) && / The report's own hold stays on, so this file stays held\.$/.test(q[1]), q.join(' | '));
        // ---- Deleted files: how many more are kept, the earlier versions of one, no answer
        _filesInfo.hold = null; _filesInfo.held = {}; _filesInfo.deleted = 302;
        var kept = function (id, o) { return $.extend({ file_id: id, name: 'old' + id + '.txt', size: 10, can_download: true, can_restore: true, deleted_by: 'kim', deleted_at: '2026-12-18 10:00:00', kept_until: '2027-01-17' }, o || {}); };
        _filesData = $.extend({}, gone, { data: [kept(201, { version_no: 3, vs: [{ id: 72, v: 2, name: 'v2 <a>.txt', size: 20, at: '2026-12-10 09:00:00', by: 'kim' }, { id: 71, v: 1, name: 'v1.txt', size: 10, at: '2026-12-09 09:00:00', by: 'kim' }] }), kept(202)], more: 300 });
        paint();
        ok('FS-deleted-more', /The newest 2 are listed; 300 more are kept\./.test($('#jfDelWrap').text()), $('#jfDelWrap .jf-intro').text());
        _filesData = $.extend({}, _filesData, { more: 1 }); paint();
        ok('FS-deleted-one-more', /The newest 2 are listed; 1 more is kept\./.test($('#jfDelWrap').text()), $('#jfDelWrap .jf-intro').text());
        _filesData = $.extend({}, _filesData, { more: 0 }); paint();
        ok('FS-deleted-no-more', !/are listed/.test($('#jfDelWrap').text()));
        var d1 = function () { return $('#jfDelWrap .jf-item[data-file-id="201"]'); };
        ok('FS-deleted-versions-button', d1().find('.jf-kvers-btn').text() === '2 earlier' && d1().find('.jf-kvers-btn').attr('aria-label') === '2 earlier versions of old201.txt' && d1().find('.jf-vers').length === 0 && /version 3, 2 earlier kept with it/.test(d1().find('.jf-meta').first().text()), d1().find('.jf-meta').text());
        d1().find('.jf-kvers-btn').trigger('click');
        var hrefs = function () { return d1().find('.jf-vers a').map(function () { return $(this).attr('href'); }).get().join(' '); };
        ok('FS-deleted-versions-list', d1().find('.jf-kvers-btn').attr('aria-expanded') === 'true' && /action=attachment&file_id=201&vid=72/.test(hrefs()) && /file_id=201&vid=71/.test(hrefs()) && !/note_id/.test(hrefs()) && texts('#jfDelWrap .jf-item[data-file-id="201"] .jf-ver-no').join() === 'Version 2,Version 1' && /v2 <a>\.txt/.test(d1().find('.jf-vers').text()), hrefs() + ' ' + d1().find('.jf-vers').text());
        paint();
        ok('FS-deleted-versions-stay-open', d1().find('.jf-vers').length === 1 && d1().find('.jf-kvers-btn').attr('aria-expanded') === 'true');
        // ---- an open history: asked for once an answer, dropped with its file
        _filesInfo.history = true; answer = function (o) { return { ok: { status: 'success', file: {}, events: [{ kind: 'added', by: 'kim', at: '2026-12-17 09:00:00' }] } }; };
        paint(); asked = [];
        d1().find('.jf-hist-btn').trigger('click');
        paint(); paint();
        ok('FS-hist-once', asked.length === 1 && /Added by/.test(d1().find('.jf-hist').text()), asked.length + ' requests');
        _filesData = $.extend({}, _filesData); paint();
        ok('FS-hist-again-with-a-new-answer', asked.length === 2, asked.length + ' requests');
        item(1).find('.jf-hist-btn').trigger('click');
        asked = [];
        _filesData = $.extend({}, _filesData, { data: [kept(202)] }); notesCache = notesCache.slice(1); paint();
        ok('FS-hist-dropped-with-the-file', !asked.length && !_fl.hist.f201 && !_fl.hist.n1, asked.length + ' ' + Object.keys(_fl.hist));
        // the words of an event; no answer: Load again
        answer = function () { return { ok: { status: 'success', file: {}, events: [{ kind: 'refused', by: 'lee', by_name: 'Lee Park', why: 'checksum', at: 'x' }, { kind: 'refused', by: 'lee', by_name: 'Lee Park', why: 'missing', version: 2, at: 'x' },
            { kind: 'details', by: 'kim', by_name: 'Kim Doe', type_changed: 1, at: 'x' }] } }; };
        item(2).find('.jf-hist-btn').trigger('click');
        var ev = texts('#jfLiveList .jf-file[data-note-id="2"] .jf-ev .jf-ev-what').join('|');
        ok('FS-hist-words', ev === 'Refused to Lee Park: it did not match its SHA-256 checksum|Refused to Lee Park (version 2): it was not in the file store|Its details changed by Kim Doe: type changed', ev);
        item(2).find('.jf-hist-btn').trigger('click');
        answer = function () { return { fail: 0 }; };
        item(3).find('.jf-hist-btn').trigger('click');
        ok('FS-hist-no-answer', /Could not load its history/.test(item(3).find('.jf-hist').text()) && item(3).find('.jf-hist .jf-again').length === 1, item(3).find('.jf-hist').text());
        answer = function () { return { ok: { status: 'success', file: {}, events: [{ kind: 'added', by: 'kim', by_name: 'Kim Doe', at: 'x' }] } }; };
        item(3).find('.jf-hist .jf-again').trigger('click');
        ok('FS-hist-load-again', /Added by Kim Doe/.test(item(3).find('.jf-hist').text()) && !item(3).find('.jf-err').length, item(3).find('.jf-hist').text());
        // Deleted files: no answer is said, never "No deleted files"
        _filesData = null; answer = function () { return { fail: 0 }; };
        loadFilesTab();
        ok('FS-deleted-no-answer', /Could not load the deleted files/.test($('#jfDelWrap').text()) && $('#jfDelWrap .jf-again').length === 1 && !_filesLoaded, $('#jfDelWrap').text());
        answer = function () { return { ok: $.extend({}, gone, { data: [kept(202)] }) }; };
        $('#jfDelWrap .jf-again').trigger('click');
        ok('FS-deleted-load-again', $('#jfDelWrap .jf-item').length === 1 && _filesLoaded, $('#jfDelWrap').text());
        _filesData = null; answer = function () { return { fail: 0, st: 'abort' }; };
        loadFilesTab();
        ok('FS-deleted-stopped-on-purpose', !/Could not/.test($('#jfDelWrap').text()), $('#jfDelWrap').text());
        $.ajax = was$; _filesInfo = info(); _fl = flFresh();
    });
}
// ---- V: main.js's upload bar
function FakeXHR() { this.upload = new EventTarget(); this.aborted = 0; FakeXHR.last = this; }
FakeXHR.prototype.abort = function () { this.aborted++; };
function prog(x, loaded, total) { var e = new Event('progress'); e.lengthComputable = true; e.loaded = loaded; e.total = total; x.upload.dispatchEvent(e); }
function runUpbar() {
    var UP = window.Penumbra.fileUploadProgress, host = document.getElementById('upHost'), foot = document.getElementById('upFoot');
    window.XMLHttpRequest = FakeXHR;
    var u = UP(host, { name: 'a.txt', size: 1024 }, '', foot), x = u.xhr();
    ok('V-xhr', x === FakeXHR.last);
    return wait(300).then(function () {
        ok('V-small-waits', !host.querySelector('.pnb-upbar'));
        return wait(150);
    }).then(function () {
        var bar = host.querySelector('.pnb-upbar');
        ok('V-small-shows', !!bar && bar.nextElementSibling === foot, host.innerHTML.slice(0, 120));
        ok('V-text0', bar && bar.querySelector('.pnb-upbar-text').textContent === 'Sending a.txt: 0 B of 1.0 KB (0%)', bar && bar.querySelector('.pnb-upbar-text').textContent);
        prog(x, 512, 1024);
        ok('V-half', bar.querySelector('.pnb-upbar-text').textContent === 'Sending a.txt: 512 B of 1.0 KB (50%)' && bar.querySelector('.pnb-upbar-fill').style.width === '50%'
            && bar.querySelector('[role="progressbar"]').getAttribute('aria-valuenow') === '50', bar.querySelector('.pnb-upbar-text').textContent);
        ok('V-aria', bar.querySelector('[role="progressbar"]').getAttribute('aria-label') === 'Sending a.txt');
        x.upload.dispatchEvent(new Event('load'));
        ok('V-sent', bar.querySelector('.pnb-upbar-text').textContent === 'Checking and saving a.txt…' && bar.querySelector('.pnb-upbar-cancel').hidden === true, bar.querySelector('.pnb-upbar-text').textContent);
        bar.querySelector('.pnb-upbar-cancel').click();
        ok('V-sent-no-cancel', x.aborted === 0 && u.cancelled() === false);
        u.done();
        ok('V-done', !host.querySelector('.pnb-upbar'));
        prog(x, 1024, 1024);
        ok('V-after-done', !host.querySelector('.pnb-upbar'));
        // big: at once; Cancel stops it
        var u2 = UP(host, { name: 'big scan.pdf', size: 3 * 1048576 }, 'File 2 of 3', foot), x2 = u2.xhr();
        return wait(5).then(function () {
            var b2 = host.querySelector('.pnb-upbar');
            ok('V-big-at-once', !!b2 && b2.querySelector('.pnb-upbar-text').textContent === 'File 2 of 3 · Sending big scan.pdf: 0 B of 3.0 MB (0%)', b2 && b2.querySelector('.pnb-upbar-text').textContent);
            prog(x2, 1048576, 3 * 1048576 + 300);   // the form's own bytes count in total
            ok('V-big-pct', /\(33%\)$/.test(b2.querySelector('.pnb-upbar-text').textContent), b2.querySelector('.pnb-upbar-text').textContent);
            b2.querySelector('.pnb-upbar-cancel').click();
            ok('V-cancel', x2.aborted === 1 && u2.cancelled() === true && b2.querySelector('.pnb-upbar-cancel').hidden === false || (x2.aborted === 1 && u2.cancelled() === true), 'aborted=' + x2.aborted);
            prog(x2, 2 * 1048576, 3 * 1048576);
            ok('V-cancel-hides', b2.querySelector('.pnb-upbar-cancel').hidden === true);
            b2.querySelector('.pnb-upbar-cancel').click();
            ok('V-cancel-once', x2.aborted === 1);
            u2.done();
            // bound to what $.ajax returned: Cancel aborts that (jQuery then says 'abort'), not the XMLHttpRequest
            var u6 = UP(host, { name: 'd.txt', size: 3 * 1048576 }, '', foot), x6 = u6.xhr(), jq = { aborted: 0, abort: function () { this.aborted++; } };
            ok('V-bind-returns', u6.bind(jq) === jq);
            return wait(5).then(function () {
                host.querySelector('.pnb-upbar .pnb-upbar-cancel').click();
                ok('V-cancel-bound', jq.aborted === 1 && x6.aborted === 0 && u6.cancelled() === true, 'jq=' + jq.aborted + ' xhr=' + x6.aborted);
                u6.done();
            });
        }).then(function () {
            // a host taken away before the bar shows: nothing drawn, nothing thrown
            var gone = document.createElement('div'); document.body.appendChild(gone); gone.remove();
            var u3 = UP(gone, { name: 'b.txt', size: 5 * 1048576 }, '', null); u3.xhr();
            return wait(5).then(function () {
                ok('V-detached', !gone.querySelector('.pnb-upbar'));
                u3.done();
                var u4 = UP(host, { name: 'c.txt', size: 5 * 1048576 }, '', document.body); u4.xhr();   // not the host's child: last
                return wait(5).then(function () {
                    ok('V-before-not-child', host.lastElementChild && host.lastElementChild.className === 'pnb-upbar');
                    u4.done();
                    var u5 = UP(host, null, '', foot); u5.xhr();
                    return wait(450).then(function () {
                        var t5 = host.querySelector('.pnb-upbar-text');
                        ok('V-no-file', !!t5 && /Sending the file: 0 B of 0 B/.test(t5.textContent), t5 && t5.textContent);
                        u5.done();
                    });
                });
            });
        });
    });
}
function finish() {
    var el = document.getElementById('out');
    el.textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
(window.FS_ONLY ? Promise.resolve().then(function () { wireFilesMenu(); wireFilesTab(); wireFilesLive(); }).then(runFsweep) : runFiles().then(runFsweep).then(runUpbar)).catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(finish);
