// jfkeep (2026-12-20): the Files tab's keep periods (lifted whole from the staged penumbra_journal.js, with the rest of the
// Files tab), driven against a fake $.ajax: a file's keep-until line and the Show filter's "Keep period" picks, Edit
// details' Kept until field (following the rule as the type and dates change, set by hand, Follow the keep period,
// Permanently; what is sent: 'rule', a date, 'forever', '' - and nothing from one who may not set it), a new version's
// word, the settings box's Kept for / Counted from selects, the report's own keep period, the "Save anyway" ask, the words
// of Deleted files and of a file's history. (delwords) A details save gives the note the keep-until date its delete
// question reads, and a row thread's card its own; a settings save that moved dates reads the rows' cards again.
// The hold-release questions and the Files tab's title, which a keep period makes longer than the days.
//   py -3 client_doc.py --tests client_keep_tests.js [--app <app dir>]
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var T = { me: 'me', admin: false, loads: 0, rowChanged: 0, syncs: 0, statuses: [], tabs: [], ajax: [], reply: null, delay: null };
function lastStatus() { return T.statuses.length ? T.statuses[T.statuses.length - 1] : [null, '']; }
function dayPlus(n) {
    var t = filesToday().split('-'), d = new Date(Date.UTC(+t[0], +t[1] - 1, +t[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
function note(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'me', AUTHOR_NAME: '', CREATED_AT: '2026-12-1' + (id % 10) + ' 10:00:00', NOTE_TEXT: 'note ' + id }, o || {}); }
function withFile(n, name, size, mime, fid) { n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime; n.ATTACH_FILE_ID = fid ? String(fid) : null; n.ATTACH_SHA256 = 'cd'.repeat(32); return n; }
$.ajax = function (o) {
    var rec = { url: o.url || '', method: o.method || 'GET', data: o.data, o: o };
    T.ajax.push(rec);
    var d = $.Deferred();
    setTimeout(function () {
        var r = T.reply ? T.reply(rec) : { ok: { status: 'success' } };
        if (r.fail) d.reject({ status: r.fail, responseJSON: r.json || null, responseText: JSON.stringify(r.json || {}) });
        else d.resolve(r.ok);
    }, T.delay ? T.delay(rec) : 1);
    var p = d.promise();
    p.abort = function () { };
    return p;
};
function lastAjax() { return T.ajax[T.ajax.length - 1]; }
function body(rec) { try { return JSON.parse(rec.data); } catch (e) { return null; } }
window.PenumbraPeople = { search: function (t, done) { done([]); }, rowHtml: function () { return ''; }, rowLabel: function () { return ''; },
    pillHtml: function (o) { return '<div class="pnb-pill ' + (o.cls || '') + '" data-uid="' + esc((o.attrs || {})['data-uid'] || '') + '"><span class="pnb-pill-name">' + esc(o.label) + '</span></div>'; } };
function item(id) { return $('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }
function ids() { return $('#jfLiveList .jf-file').map(function () { return this.getAttribute('data-note-id'); }).get().join(','); }
function setInput(el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
function setSelectByName(sel, name) {
    for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].getAttribute('data-name') === name || (name === '' && sel.options[i].value === '')) { sel.selectedIndex = i; break; } }
    sel.dispatchEvent(new Event('change', { bubbles: true }));
}
function setVal(el, v) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }
var FV = '9999-12-31';
function KTYPES() {
    return [{ name: 'Cert', group: 'HR', months: 12, keep: 5, keep_from: 'doc' }, { name: 'Badge', group: '', months: null, keep: 'forever' },
        { name: 'Memo', group: '', months: null }, { name: 'Waiver', group: '', months: 1, keep: 1, keep_from: 'expiry' }];
}
// Six notes with files: the rule's date (1), kept for good (2), its keep period over (3, by hand), a type with none (4), a
// date set by hand (5), and one with nothing said of it (6)
function kbase() {
    notesCache = [
        withFile(note(1, { CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Doe' }), 'cert.pdf', 3000, 'application/pdf', 301),
        withFile(note(2, { CREATED_BY: 'lee' }), 'badge.pdf', 1000, 'application/pdf', 302),
        withFile(note(3, { CREATED_BY: 'me' }), 'over.txt', 500, 'text/plain', 303),
        withFile(note(4, { CREATED_BY: 'lee' }), 'memo.txt', 400, 'text/plain', 304),
        withFile(note(5, { CREATED_BY: 'kim' }), 'hand.pdf', 600, 'application/pdf', 305),
        withFile(note(6, { CREATED_BY: 'lee' }), 'plain.txt', 300, 'text/plain', 306)
    ];
    installedState = true;
    _filesInfo = { kept_days: 30, deleted: 0, zip: { max_files: 500, max_bytes: 104857600 }, history: false, types: KTYPES(),
        settings: { can_edit: true, versions_max: 50, warn_days: 30, keep: 2, keep_from: 'added' },
        meta: {
            '301': { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: '2031-03-01', ad: '2026-12-18', kr: 1 },   // its newest version added after its note
            '302': { v: 1, up: 'lee', t: 'Badge', k: FV, ad: '2026-12-12', kr: 1 },
            '303': { v: 1, up: 'me', k: dayPlus(-3), ad: '2026-12-13' },
            '304': { v: 1, up: 'lee', t: 'Memo' },
            '305': { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: '2045-01-01', ad: '2026-12-15' }
        } };
    _fl = flFresh();
    T.me = 'me'; T.admin = false; T.ajax = []; T.statuses = []; T.reply = null; T.delay = null;
    $('#journalFilesBody').empty();
}
function paint() { renderFilesTab(); }
function view(v) { $('#jfView-' + v).trigger('click'); }   // (2026-12-24, frows) the tab's views
function form(id) { return item(id).find('.jf-docform'); }
function keepDate(id) { return form(id).find('.jf-keep-date'); }
function hint(id) { return form(id).find('.jf-keep-hint').text(); }
function followBtn(id) { return form(id).find('.jf-keep-rule'); }
function openDet(id) { item(id).find('.jf-det-btn').trigger('click'); return form(id); }

// ---- KC-L: the list - a file's keep-until line, the Show filter
function runLine() {
    kbase(); paint();
    var k1 = item(1).find('.jf-keep'), k2 = item(2).find('.jf-keep'), k3 = item(3).find('.jf-keep');
    ok('KC-line-until', k1.length === 1 && k1.text() === 'kept until ' + filesDay('2031-03-01') && !k1.hasClass('is-over') && /^Not removed for good before this day/.test(k1.attr('title')), k1.text());
    ok('KC-line-forever', k2.text() === 'kept permanently' && /^Never removed for good/.test(k2.attr('title')), k2.text());
    ok('KC-line-over', k3.hasClass('is-over') && k3.text() === 'keep period ended ' + filesDay(dayPlus(-3)) && item(3).hasClass('is-keep-over') && !item(1).hasClass('is-keep-over')
        && /^Its keep period ended .*Nothing is deleted: the report's owner or an editor deletes the file, or keeps it longer under Edit details\.$/.test(k3.attr('title')), k3.text() + ' | ' + k3.attr('title'));
    ok('KC-line-none', !item(4).find('.jf-keep').length && !item(6).find('.jf-keep').length);
    var $sh = $('#jfShow'), vals = $sh.find('optgroup[label="Keep period"] option').map(function () { return this.value + '=' + $(this).text(); }).get();
    ok('KC-show-options', !$sh.prop('hidden') && vals.join('|') === 'k:over=Keep period ended|k:any=With a keep-until date|k:none=With no keep-until date', vals.join('|'));
    var show = function (v) { $sh.val(v).trigger('change'); return ids(); };
    ok('KC-show-over', show('k:over') === '3', ids());
    ok('KC-show-zip', $('#jfZipBtn').text() === 'Download' && /^One file, /.test($('#jfZipBtn').attr('title')) && $('#jfFound').text() === '1 of 6', $('#jfZipBtn').text() + ' ' + $('#jfZipBtn').attr('title'));
    ok('KC-show-any', show('k:any') === '5,3,2,1', ids());
    ok('KC-show-none', show('k:none') === '6,4', ids());
    show('k:over');
    _filesInfo.meta['303'].k = dayPlus(3); _fl.rows = null; flPaintList();   // kept longer: no file's keep period is over, and the pick still stands
    ok('KC-show-over-none', ids() === '' && /No files: Show is set to .Keep period ended.\./.test($('#jfLiveList').text()) && !item(3).length, $('#jfLiveList').text());
    _filesInfo.meta['303'].k = filesToday(); _fl.rows = null; flPaintList();   // its last day is today: not over yet
    ok('KC-show-last-day', ids() === '', ids());
    kbase();
    ['301', '302', '303', '305'].forEach(function (f) { delete _filesInfo.meta[f].k; });
    paint();
    ok('KC-show-no-keep-group', !$('#jfShow optgroup[label="Keep period"]').length && $('#jfShow optgroup[label="Document type"]').length === 1, $('#jfShow').html().slice(0, 200));
    return Promise.resolve();
}

// ---- KC-D: Edit details' Kept until
function runDetails() {
    kbase(); paint();
    var $f = openDet(1);
    ok('KC-det-open', $f.length === 1 && keepDate(1).day() === '2031-03-01' && !keepDate(1).prop('disabled') && !form(1).find('.jf-keep-fv').prop('checked')
        && hint(1) === 'Kept until ' + filesDay('2031-03-01') + ', as its type says: 5 years from the document\'s date.' && followBtn(1).prop('hidden') && _fl.det['1'].ka === '1', hint(1));
    setInput(form(1).find('.journal-doc-date')[0], '2026-06-01');
    ok('KC-det-follows-date', keepDate(1).day() === '2031-06-01' && hint(1) === 'Kept until ' + filesDay('2031-06-01') + ', as its type says: 5 years from the document\'s date.', keepDate(1).day() + ' ' + hint(1));
    setInput(form(1).find('.journal-doc-date')[0], '');
    ok('KC-det-no-date', keepDate(1).day() === '2031-12-18' && hint(1) === 'Kept until ' + filesDay('2031-12-18') + ', as its type says: 5 years from the day it was added (it has no date).', keepDate(1).day() + ' ' + hint(1));
    setInput(form(1).find('.journal-doc-date')[0], '2026-06-01');
    flPaintList();   // drawn again: the form as it was
    ok('KC-det-draft', keepDate(1).day() === '2031-06-01' && _fl.det['1'].ka === '1', keepDate(1).day());
    T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-06-01', k: '2031-06-01', ad: '2026-12-11', kr: 1 }, message: 'Saved.' } }; };
    form(1).find('.jf-det-save').trigger('click');
    var b = body(lastAjax());
    ok('KC-det-body-rule', b && b.action === 'file_details' && b.retain_until === 'rule' && b.doc_date === '2026-06-01' && b.doc_type === 'Cert', JSON.stringify(b));
    return wait(30).then(function () {
        ok('KC-det-saved', !form(1).length && item(1).find('.jf-keep').text() === 'kept until ' + filesDay('2031-06-01') && _filesInfo.meta['301'].k === '2031-06-01', item(1).find('.jf-keep').text());
        // by hand: a date typed
        openDet(1);
        setInput(keepDate(1)[0], '2040-01-01');
        ok('KC-det-hand', _fl.det['1'].ka === '0' && hint(1) === 'Set by hand: the report\'s keep periods do not move it.' && !followBtn(1).prop('hidden'), hint(1));
        setInput(form(1).find('.journal-doc-date')[0], '2026-09-01');   // its date changed: a date set by hand stays
        ok('KC-det-hand-stays', keepDate(1).day() === '2040-01-01', keepDate(1).day());
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-09-01', k: '2040-01-01', ad: '2026-12-11' }, message: 'Saved.' } }; };
        form(1).find('.jf-det-save').trigger('click');
        var b = body(lastAjax());
        ok('KC-det-body-date', b && b.retain_until === '2040-01-01' && b.doc_date === '2026-09-01', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        // opened again: set by hand, and it says so; Follow the keep period puts the rule's back
        openDet(1);
        ok('KC-det-hand-open', _fl.det['1'].ka === '0' && keepDate(1).day() === '2040-01-01' && hint(1) === 'Set by hand: the report\'s keep periods do not move it.' && !followBtn(1).prop('hidden'), hint(1));
        followBtn(1).trigger('click');
        ok('KC-det-follow', _fl.det['1'].ka === '1' && keepDate(1).day() === '2031-09-01' && followBtn(1).prop('hidden') && document.activeElement === keepDate(1)[0]
            && hint(1) === 'Kept until ' + filesDay('2031-09-01') + ', as its type says: 5 years from the document\'s date.', keepDate(1).day() + ' ' + hint(1));
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-09-01', k: '2031-09-01', ad: '2026-12-11', kr: 1 }, message: 'Saved.' } }; };
        form(1).find('.jf-det-save').trigger('click');
        ok('KC-det-body-follow', body(lastAjax()).retain_until === 'rule', lastAjax().data);
        return wait(30);
    }).then(function () {
        // permanently: the date put away; sent as 'forever'
        openDet(1);
        var fv = form(1).find('.jf-keep-fv')[0];
        fv.click();   // (2026-12-23, fsweep) as a person does: input, then change
        ok('KC-det-forever', _fl.det['1'].ka === '0' && keepDate(1).prop('disabled') && hint(1) === 'Set by hand: the report\'s keep periods do not move it.', keepDate(1).prop('disabled'));
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-09-01', k: FV, ad: '2026-12-11' }, message: 'Saved.' } }; };
        form(1).find('.jf-det-save').trigger('click');
        ok('KC-det-body-forever', body(lastAjax()).retain_until === 'forever', lastAjax().data);
        return wait(30);
    }).then(function () {
        openDet(1);
        var fv = form(1).find('.jf-keep-fv')[0];
        ok('KC-det-forever-open', fv.checked && keepDate(1).prop('disabled') && keepDate(1).day() === '' && _fl.det['1'].ka === '0', keepDate(1).day());
        fv.click();
        setInput(keepDate(1)[0], '');   // no keep period
        ok('KC-det-cleared', !keepDate(1).prop('disabled') && keepDate(1).day() === '', keepDate(1).day());
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-09-01' }, message: 'Saved.' } }; };
        form(1).find('.jf-det-save').trigger('click');
        ok('KC-det-body-none', body(lastAjax()).retain_until === '', lastAjax().data);
        return wait(30);
    }).then(function () {
        ok('KC-det-none-saved', !item(1).find('.jf-keep').length, item(1).find('.jf-doc').text());
        // no date, though a rule gives one: as set by hand (cleared) - Follow the keep period gives it one
        openDet(1);
        ok('KC-det-none-open', _fl.det['1'].ka === '0' && keepDate(1).day() === '' && hint(1) === 'Set by hand: the report\'s keep periods do not move it.' && !followBtn(1).prop('hidden'), hint(1));
        item(1).find('.jf-det-cancel').trigger('click');
        // a type with no keep period, then one with years (from the day it was added: it has no date), then one kept for good
        var $g = openDet(4);
        ok('KC-det-type-none', _fl.det['4'].ka === '1' && keepDate(4).day() === '' && hint(4) === 'Its type has no keep period.' && followBtn(4).prop('hidden'), hint(4));
        setSelectByName($g.find('.journal-doc-type')[0], 'Cert');
        ok('KC-det-type-years', keepDate(4).day() === '2031-12-14' && hint(4) === 'Kept until ' + filesDay('2031-12-14') + ', as its type says: 5 years from the day it was added (it has no date).', keepDate(4).day() + ' ' + hint(4));
        setSelectByName(form(4).find('.journal-doc-type')[0], 'Badge');
        ok('KC-det-type-forever', form(4).find('.jf-keep-fv').prop('checked') && keepDate(4).prop('disabled') && hint(4) === 'Kept permanently, as its type says.', hint(4));
        setSelectByName(form(4).find('.journal-doc-type')[0], 'Waiver');
        var ex1 = P.journalAddMonths('2026-12-14', 1), kx1 = P.journalAddMonths(ex1, 12);   // valid a month: its expiry filled in, and counted from. (2026-12-23, fsweep) from the day the file was added, not today
        ok('KC-det-type-expiry', form(4).find('.journal-doc-exp').day() === ex1 && keepDate(4).day() === kx1 && hint(4) === 'Kept until ' + filesDay(kx1) + ', as its type says: 1 year from the day it expires.', hint(4));
        setInput(form(4).find('.journal-doc-exp')[0], '');
        ok('KC-det-type-no-expiry', keepDate(4).day() === '2027-12-14' && hint(4) === 'Kept until ' + filesDay('2027-12-14') + ', as its type says: 1 year from the day it was added (it has no expiry).', hint(4));
        setInput(form(4).find('.journal-doc-exp')[0], '2027-06-30');
        ok('KC-det-type-expiry-date', keepDate(4).day() === '2028-06-30' && hint(4) === 'Kept until ' + filesDay('2028-06-30') + ', as its type says: 1 year from the day it expires.', hint(4));
        setSelectByName(form(4).find('.journal-doc-type')[0], '');
        ok('KC-det-type-off', keepDate(4).day() === '2028-12-14' && hint(4) === 'Kept until ' + filesDay('2028-12-14') + ', as the report says of files with no type: 2 years from the day it was added.', hint(4));
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 304, meta: { v: 1, up: 'lee', e: '2027-06-30', k: '2028-12-14', kr: 1 }, message: 'Saved.' } }; };
        form(4).find('.jf-det-save').trigger('click');
        var b = body(lastAjax());
        ok('KC-det-body-type', b && b.retain_until === 'rule' && b.doc_type === '' && b.expires_on === '2027-06-30', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        // a type off the list, a date: no rule says - nothing to follow
        kbase(); _filesInfo.meta['305'] = { v: 1, up: 'kim', t: 'Old', g: '', k: '2030-01-01', ad: '2026-12-15' }; paint();
        openDet(5);
        ok('KC-det-unlisted', _fl.det['5'].ka === '0' && keepDate(5).day() === '2030-01-01' && hint(5) === 'Its type is not on the report\'s list any more: the file keeps the date it has, and no keep period moves it.' && followBtn(5).prop('hidden'), hint(5));   // (2026-12-23, fsweep) nobody had set it by hand
        setInput(keepDate(5)[0], '2030-02-02');
        ok('FS-keep-unlisted-typed', hint(5) === 'Set by hand: the report\'s keep periods do not move it.' && followBtn(5).prop('hidden'), hint(5));
        item(5).find('.jf-det-cancel').trigger('click');
        _filesInfo.meta['305'] = { v: 1, up: 'kim', t: 'Old', g: '', ad: '2026-12-15' }; _fl = flFresh(); paint();
        openDet(5);
        ok('KC-det-unlisted-none', _fl.det['5'].ka === '1' && keepDate(5).day() === '' && hint(5) === 'Its type is not on the report\'s list any more: no keep period moves this date.' && followBtn(5).prop('hidden'), hint(5));
        // one who may not set it (the uploader, no editor): no field, and nothing sent of it
        kbase(); _filesInfo.settings.can_edit = false; T.me = 'kim'; paint();
        openDet(1);
        ok('KC-det-not-editor', form(1).length === 1 && !keepDate(1).length && !form(1).find('.jf-keep-fv').length && !form(1).find('.jf-keep-rule').length, form(1).text());
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 301, meta: _filesInfo.meta['301'], message: 'Saved.' } }; };
        form(1).find('.jf-det-save').trigger('click');
        var b = body(lastAjax());
        ok('KC-det-not-editor-body', b && !('retain_until' in b) && b.action === 'file_details', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        // an administrator who is no editor: the field
        kbase(); _filesInfo.settings.can_edit = false; T.admin = true; paint();
        openDet(2);
        ok('KC-det-admin', keepDate(2).length === 1 && form(2).find('.jf-keep-fv').prop('checked') && hint(2) === 'Kept permanently, as its type says.', hint(2));
        T.admin = false;
        // a new version: its keep period counted again, when the date is the rule's
        kbase(); T.me = 'kim'; paint();
        item(1).find('.jf-nv-btn').trigger('click');
        ok('KC-nv-again', /Its keep period is counted again from the new version's date\.$/.test(item(1).find('.jf-nv-note').first().text()), item(1).find('.jf-nv-note').first().text());
        item(5).find('.jf-nv-btn').trigger('click');
        ok('KC-nv-hand', !/keep period/.test(item(5).find('.jf-nv-note').first().text()), item(5).find('.jf-nv-note').first().text());
        T.me = 'me';
    });
}

// ---- KC-S: the settings box
function runSettings() {
    kbase(); _filesInfo.settings.notify = ['kim']; paint();
    var sum = $('#jfSetWrap .jf-intro').first().text();
    ok('KC-set-summary', sum === '4 document types: Cert, Badge, Memo, Waiver. Kept: Cert 5 years, Badge permanently, Waiver 1 year; files with no type 2 years.'
        + ' 1 person is told of files that expire: 30 days before, and on the day; and once when a file\'s keep period is over.', sum);
    _filesInfo.types = [{ name: 'Memo', group: '', months: null }]; _filesInfo.settings.keep = null; paint();
    sum = $('#jfSetWrap .jf-intro').first().text();
    ok('KC-set-summary-none', sum === '1 document type: Memo. 1 person is told of files that expire: 30 days before, and on the day.', sum);
    kbase(); paint();
    var types = KTYPES().concat([{ name: 'Lab book', group: '', months: null, keep: 13, keep_from: 'added' }]);
    var GET = { status: 'success', ready: true, types: types, can_edit: true, notify: [], names: {}, rev: 'r7', by: 'lee', at: '2026-12-19 08:00:00', warn: [],
        versions_max: 50, warn_days: 30, types_max: 100, notify_max: 50, keep: 2, keep_from: 'added', keep_years_max: 99, kept_days: 30 };
    T.reply = function (rec) { return /action=files_settings/.test(rec.url) ? { ok: GET } : { ok: { status: 'error', message: '?' } }; };
    view('set'); $('#jfSetWrap .jf-set-open').trigger('click');
    return wait(30).then(function () {
        var $r = $('#jfSetWrap .jf-t-row'), kv = function (i) { return $r.eq(i).find('.jf-t-keep').val(); }, fv = function (i) { return $r.eq(i).find('.jf-t-from').val(); }, fd = function (i) { return $r.eq(i).find('.jf-t-from').prop('disabled'); };
        ok('KC-set-form', $r.length === 5 && kv(0) === '5' && fv(0) === 'doc' && !fd(0) && kv(1) === 'forever' && fd(1) && kv(2) === '' && fd(2) && kv(3) === '1' && fv(3) === 'expiry' && !fd(3),
            [kv(0), fv(0), kv(1), kv(2), kv(3), fv(3)].join(','));
        var opts = $r.eq(4).find('.jf-t-keep option').map(function () { return this.value; }).get();
        ok('KC-set-off-list-years', kv(4) === '13' && $r.eq(4).find('.jf-t-keep option:selected').text() === '13 years' && opts.join(',') === ',1,2,3,4,5,6,7,8,9,10,12,13,15,20,25,30,40,50,75,99,forever', opts.join(','));
        ok('KC-set-words', $r.eq(0).find('.jf-t-keep option[value="1"]').text() === '1 year' && $r.eq(0).find('.jf-t-keep option[value=""]').text() === 'No keep period'
            && $r.eq(0).find('.jf-t-keep option[value="forever"]').text() === 'Permanently' && $r.eq(0).find('.jf-t-from option').map(function () { return $(this).text(); }).get().join('|')
                === 'the day it is added|the document\'s own date|the day it expires', $r.eq(0).find('.jf-t-from').text());
        var $dk = $('#jfSetWrap .jf-d-keep'), $df = $('#jfSetWrap .jf-d-from');
        ok('KC-set-default', $dk.val() === '2' && $df.val() === 'added' && !$df.prop('disabled') && /^Files with no document type are kept/.test($('#jfSetWrap .jf-keep-def').text()), $dk.val() + ' ' + $df.val());
        setVal($r.eq(0).find('.jf-t-keep')[0], '');
        ok('KC-set-from-off', $r.eq(0).find('.jf-t-from').prop('disabled'));
        setVal($r.eq(0).find('.jf-t-keep')[0], '7');
        ok('KC-set-from-on', !$r.eq(0).find('.jf-t-from').prop('disabled'));
        T.reply = function () { return { fail: 409, json: { status: 'error', code: 'keep_earlier', earlier: 2, deleted: 0, over: 0, moved: 5,
            message: 'This keeps 2 files for less time than now. Nothing was saved yet: confirm to go ahead.' } }; };
        $('#jfSetWrap .jf-set-save').trigger('click');
        var b = body(lastAjax());
        ok('KC-set-body', b && b.action === 'files_settings' && b.rev === 'r7' && JSON.stringify(b.types) === JSON.stringify([
            { name: 'Cert', group: 'HR', months: '12', keep: 7, keep_from: 'doc' }, { name: 'Badge', group: '', months: null, keep: 'forever' }, { name: 'Memo', group: '', months: null },
            { name: 'Waiver', group: '', months: '1', keep: 1, keep_from: 'expiry' }, { name: 'Lab book', group: '', months: null, keep: 13, keep_from: 'added' }])
            && b.keep === 2 && b.keep_from === 'added' && !('keep_confirm' in b), JSON.stringify(b));
        return wait(30);
    }).then(function () {
        var $e = $('#jfSetWrap .jf-set-earlier');
        ok('KC-set-earlier', !$e.prop('hidden') && $e.find('p').text() === 'This keeps 2 files for less time than now. Nothing was saved yet: confirm to go ahead.' && $e.find('.jf-set-anyway').length === 1
            && document.activeElement === $e.find('.jf-set-anyway')[0] && $('#jfSetWrap .jf-setbox.is-open').length === 1 && !$('#jfSetWrap .jf-set-save').prop('disabled')
            && $('#jfSetWrap .jf-set-save').text() === 'Save' && $('#jfSetWrap .jf-t-row').eq(0).find('.jf-t-keep').val() === '7', $e.text());
        // changed again: asked again
        setVal($('#jfSetWrap .jf-t-row').eq(3).find('.jf-t-keep')[0], '2');
        ok('KC-set-earlier-gone', $('#jfSetWrap .jf-set-earlier').prop('hidden') && $('#jfSetWrap .jf-set-earlier').html() === '');
        $('#jfSetWrap .jf-set-save').trigger('click');
        return wait(30);
    }).then(function () {
        ok('KC-set-earlier-again', !$('#jfSetWrap .jf-set-earlier').prop('hidden') && !('keep_confirm' in body(lastAjax())), lastAjax().data);
        var loads = T.loads, rows = T.rowChanged;
        T.reply = function () { return { ok: { status: 'success', types: [], can_edit: true, notify: [], names: {}, rev: 'r8', warn: [], keep: 2, keep_from: 'added', moved: 5,
            message: 'Saved. 5 files\' keep-until dates moved with the keep periods.' } }; };
        $('#jfSetWrap .jf-set-anyway').trigger('click');
        var b = body(lastAjax());
        ok('KC-set-anyway-body', b && b.keep_confirm === 1 && b.rev === 'r7' && b.types[3].keep === 2, JSON.stringify(b));
        return wait(30).then(function () {
            ok('KC-set-anyway-saved', !$('#jfSetWrap .jf-setbox.is-open').length && $('#jfSetWrap .jf-set-msg').text() === 'Saved. 5 files\' keep-until dates moved with the keep periods.'
                && T.loads === loads + 1 && lastStatus()[0] === 'success' && lastStatus()[1] === esc('Saved. 5 files\' keep-until dates moved with the keep periods.')
                && _filesInfo.settings.keep === 2 && _filesInfo.settings.rev === 'r8', $('#jfSetWrap').text());
            ok('DW-set-moved-rows', T.rowChanged === rows + 1, 'rows read again ' + (T.rowChanged - rows));   // (delwords) their cards' delete question reads the dates
        });
    }).then(function () {
        // no moves: Saved. alone, and the list not read again; the report's own keep period taken off
        kbase(); paint();
        T.reply = function (rec) { return /action=files_settings/.test(rec.url) ? { ok: { status: 'success', ready: true, types: KTYPES(), can_edit: true, notify: [], names: {}, rev: 'r2', warn: [],
            versions_max: 50, warn_days: 30, types_max: 100, notify_max: 50, keep: 'forever' } } : { ok: { status: 'error' } }; };
        $('#jfSetWrap .jf-set-open').trigger('click');
        return wait(30);
    }).then(function () {
        ok('KC-set-default-forever', $('#jfSetWrap .jf-d-keep').val() === 'forever' && $('#jfSetWrap .jf-d-from').prop('disabled'), $('#jfSetWrap .jf-d-keep').val());
        setVal($('#jfSetWrap .jf-d-keep')[0], '');
        var loads = T.loads, rows = T.rowChanged;
        T.reply = function () { return { ok: { status: 'success', types: KTYPES(), can_edit: true, notify: [], names: {}, rev: 'r3', warn: [], moved: 0, message: 'Saved.' } }; };
        $('#jfSetWrap .jf-set-save').trigger('click');
        var b = body(lastAjax());
        ok('KC-set-default-off-body', b && !('keep' in b) && !('keep_from' in b), JSON.stringify(b));
        return wait(30).then(function () {
            ok('KC-set-no-moves', $('#jfSetWrap .jf-set-msg').text() === 'Saved.' && T.loads === loads && _filesInfo.settings.keep === null, $('#jfSetWrap .jf-set-msg').text());
            ok('DW-set-no-moves-rows', T.rowChanged === rows, 'rows read again ' + (T.rowChanged - rows));
        });
    });
}

// ---- KC-K: Deleted files and a file's history
function runWords() {
    kbase();
    var meta = function (o) { return $('<ul>' + filesItemHtml($.extend({ file_id: 9, name: 'x.pdf', size: 10, can_download: true, deleted_by: 'me', deleted_at: '2026-12-19 10:00:00', version_no: 1 }, o)) + '</ul>').find('.jf-meta').text(); };
    var m1 = meta({ kept_until: '2031-03-01', keep: '2031-03-01' });
    ok('KC-del-keep', m1.indexOf(' · kept until ' + filesDay('2031-03-01') + ' (its keep period)') > 0, m1);
    var m2 = meta({ kept_until: null, keep: FV });
    ok('KC-del-forever', m2.indexOf(' · kept permanently (its keep period)') > 0 && m2.indexOf('kept until') < 0, m2);
    var m3 = meta({ kept_until: '2027-01-18', keep: '2027-01-05' });
    ok('KC-del-30-days', m3.indexOf(' · removed on or after ' + filesDay('2027-01-18')) > 0 && m3.indexOf('(its keep period)') < 0 && m3.indexOf('kept until') < 0, m3);
    var m4 = meta({ kept_until: '2027-01-18' });
    ok('KC-del-no-keep', m4.indexOf(' · removed on or after ' + filesDay('2027-01-18')) > 0 && m4.indexOf('keep period') < 0 && m4.indexOf('kept until') < 0, m4);
    var m5 = meta({ kept_until: null, keep: FV, held: true });
    var h5 = $('<ul>' + filesItemHtml({ file_id: 9, name: 'x.pdf', size: 10, held: true, hold: { report: true }, keep: FV, kept_until: null, deleted_at: '2026-12-19 10:00:00', version_no: 1 }) + '</ul>');
    ok('KC-del-held-first', h5.find('.jf-chipline .jf-held-tag').text() === 'On hold' && m5.indexOf('permanently') < 0 && meta({ kept_until: '2031-03-01', keep: '2031-03-01', held: true }).indexOf('kept') < 0, m5);   // (2026-12-24, frows) a badge beside its name
    var h = $('<ul>' + filesItemHtml({ file_id: 10, name: null, size: 10, private: true, deleted_at: '2026-12-19 10:00:00', kept_until: '2031-03-01', keep: '2031-03-01', version_no: 1 }) + '</ul>');
    ok('KC-del-private-why', /It is here only because its keep period has not ended\.$/.test(h.find('.jf-note').text()), h.find('.jf-note').text());
    h = $('<ul>' + filesItemHtml({ file_id: 11, name: null, size: 10, private: true, held: true, deleted_at: '2026-12-19 10:00:00', kept_until: '2027-01-18', version_no: 1 }) + '</ul>');
    ok('KC-del-private-held', /It is here only because it is on hold\.$/.test(h.find('.jf-note').text()), h.find('.jf-note').text());
    // deleted before its thread was made private: neither held nor in its keep period, it only stays its 30 days
    var late = [undefined, '2020-01-01'].map(function (k) { return $('<ul>' + filesItemHtml({ file_id: 12, name: null, size: 10, private: true, deleted_at: '2026-12-19 10:00:00', kept_until: '2027-01-18', keep: k, version_no: 1 }) + '</ul>').find('.jf-note').text(); });
    ok('FS-del-private-30-days', late[0] === 'Its note was in a private thread, so nothing else about it was kept. It is removed for good when its 30 days are over.' && late[1] === late[0], late);
    var tg = [1, 3].map(function (n) { return $('<ul>' + filesItemHtml({ file_id: 13, name: 'x.pdf', size: 10, can_restore: true, together: n, deleted_at: '2026-12-19 10:00:00', kept_until: '2027-01-18', version_no: 1 }) + '</ul>').find('.jf-together').text(); });
    ok('FS-del-together', tg.join('|') === 'Comes back with 1 other file of its thread; notes without a file are not kept.|Comes back with 3 other files of its thread; notes without a file are not kept.', tg);
    var ev = flEventHtml({ kind: 'details', by: 'owner', at: '2026-12-20 10:00:00', rule: true, was: { retain_until: '2031-03-01' }, now: { retain_until: '2033-03-01' } });
    ok('KC-hist-rule', $(ev).find('.jf-ev-what').text() === 'Moved with the report\'s keep periods, changed by owner: keep-until date ' + filesDay('2031-03-01') + ' to ' + filesDay('2033-03-01'), $(ev).text());
    ev = flEventHtml({ kind: 'details', by: 'me', at: '2026-12-20 10:00:00', was: { doc_type: 'Cert', doc_group: 'HR', retain_until: FV }, now: { doc_type: 'Cert', doc_group: 'HR', retain_until: null } });
    ok('KC-hist-details', $(ev).find('.jf-ev-what').text() === 'Its details changed by you: keep-until date permanent to none', $(ev).text());
    ev = flEventHtml({ kind: 'version', version: 2, by: 'lee', name: 'v2.pdf', size: 2048, at: '2026-12-20 10:00:00', keep: '2028-12-19' });
    ok('KC-hist-version', $(ev).find('.jf-ev-what').text() === 'Version 2 added by lee: v2.pdf (2.0 KB); its keep-until date now ' + filesDay('2028-12-19'), $(ev).text());
    ev = flEventHtml({ kind: 'version', version: 3, by: 'lee', name: 'v3.pdf', size: 2048, at: '2026-12-20 10:00:00', keep: null });
    ok('KC-hist-version-none', $(ev).find('.jf-ev-what').text() === 'Version 3 added by lee: v3.pdf (2.0 KB); its keep-until date now none', $(ev).text());
    ev = flEventHtml({ kind: 'version', version: 4, by: 'lee', name: 'v4.pdf', size: 2048, at: '2026-12-20 10:00:00' });
    ok('KC-hist-version-same', $(ev).find('.jf-ev-what').text().indexOf('keep') < 0, $(ev).text());
    // the Deleted files section says how long
    kbase(); _filesInfo.deleted = 0; paint();
    var intro = $('#jfDelWrap .jf-intro').first().text();
    ok('KC-del-intro', intro === 'Files of deleted notes stay here at least 30 days before they are removed for good. Files of private threads are not kept. Restore puts a file back with its note.', intro);   // (2026-12-27, ftidy) short: each file's line has its own day
    return Promise.resolve();
}
function finish() {
    var el = document.getElementById('out');
    el.textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
// ---- DW-D: (delwords) a details save gives the note its file's new keep-until date (what the delete question reads), and
// a row thread's card is read again when its date moved
function detSave(id, reply) {
    openDet(id);
    T.reply = function () { return { ok: reply }; };
    form(id).find('.jf-det-save').trigger('click');
    return wait(30);
}
function runDetKeep() {
    kbase();
    notesCache[0].ATTACH_KEEP = '2031-03-01';   // as the list gives it
    notesCache.push(withFile(note(7, { SCOPE: 'row', ROW_KEY: 'k1', ROW_LABEL: 'Row one', CREATED_BY: 'kim', ATTACH_KEEP: '2030-05-05' }), 'row.pdf', 700, 'application/pdf', 307));
    _filesInfo.meta['307'] = { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2025-05-05', k: '2030-05-05', ad: '2026-12-17', kr: 1 };
    paint();
    var rows = T.rowChanged, n7 = notesCache[notesCache.length - 1];
    return detSave(1, { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: '2040-01-01', ad: '2026-12-18' }, message: 'Saved.' }).then(function () {
        ok('DW-det-keep-moved', notesCache[0].ATTACH_KEEP === '2040-01-01' && _filesInfo.meta['301'].k === '2040-01-01', notesCache[0].ATTACH_KEEP);
        ok('DW-det-report-no-rows', T.rowChanged === rows, 'rows read again ' + (T.rowChanged - rows));   // a report note: no row card holds it
        return detSave(1, { status: 'success', changed: true, file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01' }, message: 'Saved.' });
    }).then(function () {
        ok('DW-det-keep-cleared', !('ATTACH_KEEP' in notesCache[0]), JSON.stringify(notesCache[0].ATTACH_KEEP));
        notesCache[0].ATTACH_KEEP = '2031-03-01';
        return detSave(1, { status: 'success', changed: true, file_id: 301, message: 'Saved.' });   // nothing at all said of the file now
    }).then(function () {
        ok('DW-det-keep-no-meta', !('ATTACH_KEEP' in notesCache[0]) && !('301' in _filesInfo.meta), JSON.stringify(notesCache[0].ATTACH_KEEP));
        return detSave(7, { status: 'success', changed: true, file_id: 307, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2025-05-05', k: '2035-05-05', ad: '2026-12-17' }, message: 'Saved.' });
    }).then(function () {
        ok('DW-det-row-moved', n7.ATTACH_KEEP === '2035-05-05' && T.rowChanged === rows + 1, n7.ATTACH_KEEP + ', rows read again ' + (T.rowChanged - rows));
        return detSave(7, { status: 'success', changed: false, file_id: 307, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2025-05-05', k: '2035-05-05', ad: '2026-12-17' }, message: 'Nothing changed.' });
    }).then(function () {
        ok('DW-det-row-same', n7.ATTACH_KEEP === '2035-05-05' && T.rowChanged === rows + 1, 'rows read again ' + (T.rowChanged - rows));   // its date did not move: not read again
        return detSave(7, { status: 'success', changed: true, file_id: 307, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2025-05-05' }, message: 'Saved.' });
    }).then(function () {
        ok('DW-det-row-cleared', !('ATTACH_KEEP' in n7) && T.rowChanged === rows + 2, JSON.stringify(n7.ATTACH_KEEP) + ', rows read again ' + (T.rowChanged - rows));
    });
}
// ---- DW-R: (delwords) the hold-release questions and the Files tab's title: a deleted file within its keep period stays
function runRelease() {
    kbase();
    var tt = typeof filesTabTitle === 'function' ? filesTabTitle : function () { return 'no filesTabTitle'; };   // (a build before it has none)
    ok('DW-tab-title', tt(3, 1) === '3 files on notes; 1 deleted, kept at least 30 days' && tt(1, 0) === '1 file on notes'
        && tt(0, 2) === 'No files on notes; 2 deleted, kept at least 30 days', tt(3, 1) + ' | ' + tt(0, 2));
    var asked = [], was = window.confirm;
    window.confirm = function (m) { asked.push(String(m)); return false; };   // the question read, nothing released
    var it = function (fid, o) { return $.extend({ file_id: fid, name: null, private: true, held: true, deleted_at: '2026-12-01 10:00:00', size: 10, version_no: 1 }, o); };
    _filesData = { kept_days: 30, data: [it(21, { kept_until: '2031-03-01', keep: '2031-03-01' }), it(22, { kept_until: null, keep: FV }),
        it(23, { kept_until: dayPlus(10), keep: dayPlus(-1) }), it(24, { kept_until: dayPlus(29), keep: filesToday() }), it(25, { kept_until: dayPlus(10) }),
        it(26, { name: 'old.pdf', private: false, deleted_at: '2026-10-01 10:00:00', kept_until: dayPlus(-5) }), it(27, { name: 'kept.pdf', private: false, kept_until: '2031-03-01', keep: '2031-03-01' })] };
    var release = function (fid) {
        var $it = $('<div class="jf-item" data-file-id="' + fid + '"><button type="button" class="jf-file-release">Release hold</button></div>').appendTo('body');
        asked = []; $it.find('.jf-file-release').trigger('click'); $it.remove();
        return asked.length === 1 ? asked[0] : 'asked ' + asked.length;
    };
    var P1 = 'Release the hold on this file? It is a private thread\'s file whose note was deleted, ', q;
    q = release(21); ok('DW-rel-priv-kept', q === P1 + 'but its keep period has not ended: it stays in Deleted files until ' + filesDay('2031-03-01') + ', then it is deleted for good.', q);
    q = release(22); ok('DW-rel-priv-forever', q === P1 + 'but its keep period has not ended: it stays in Deleted files for good: its keep period has no end.', q);
    q = release(23); ok('DW-rel-priv-over', q === P1 + 'so it is deleted now, for good.', q);   // its keep period ended yesterday
    q = release(24); ok('DW-rel-priv-last-day', q === P1 + 'but its keep period has not ended: it stays in Deleted files until ' + filesDay(dayPlus(29)) + ', then it is deleted for good.', q);   // its last day: kept, to its days
    q = release(25); ok('DW-rel-priv-none', q === P1 + 'so it is deleted now, for good.', q);
    q = release(26); ok('DW-rel-public-due', q === 'Release the hold on this file? Its note was deleted over 30 days ago, so it is removed at the next clean-up.', q);
    q = release(27); ok('DW-rel-public-kept', q === 'Release the hold on this file?', q);
    asked = [];
    var $r = $('<button type="button" class="jf-report-release">Release</button>').appendTo('body'); $r.trigger('click'); $r.remove();
    ok('DW-rel-report', asked.length === 1 && asked[0] === 'Release the hold on this report\'s files? The files it holds are treated like any others again: a deleted one kept over 30 days is removed'
        + ' at the next clean-up, and a private thread\'s deleted file now, but one within its keep period stays in Deleted files to its end. A file held on its own stays held.', asked[0]);
    ok('DW-rel-nothing-sent', T.ajax.length === 0, JSON.stringify(T.ajax.map(function (r) { return r.data; })));
    window.confirm = was; _filesData = null;
    return Promise.resolve();
}
// ---- FS (2026-12-23, fsweep): Permanently on the first click; a date that stands longer than the rule says; two people at once
async function runFsKeep() {
    var b, m, fv, SAVED = { ok: { status: 'success', changed: true, file_id: 301, meta: { v: 1, t: 'Cert', g: 'HR', d: '2026-03-01', k: '2031-03-01', ad: '2026-12-11', kr: 1 }, message: 'Saved.' } };
    var save = async function (id) { form(id).find('.jf-det-save').trigger('click'); b = body(lastAjax()); await wait(30); };
    T.reply = function () { return SAVED; };
    kbase(); paint(); openDet(1);
    fv = form(1).find('.jf-keep-fv')[0]; fv.click();
    ok('FS-keep-click', fv.checked && _fl.det['1'].ka === '0' && _fl.det['1'].kf === '1' && keepDate(1).prop('disabled'), hint(1));
    await save(1);
    ok('FS-keep-click-body', b.retain_until === 'forever' && b.was.retain_until === '2031-03-01', JSON.stringify(b));
    openDet(1); fv = form(1).find('.jf-keep-fv')[0]; fv.click(); fv.click();
    ok('FS-keep-click-off', !fv.checked && !keepDate(1).prop('disabled') && _fl.det['1'].kf === '');
    item(1).find('.jf-det-cancel').trigger('click');
    // kept longer than its rule says (ko): not by hand, and the date stays until the rule gives a later one
    m = _filesInfo.meta['301'] = { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: '2040-01-01', ko: 1, ad: '2026-12-11' }; paint();
    openDet(1);
    ok('FS-keep-over', keepDate(1).day() === '2040-01-01' && hint(1) === 'Kept longer than its type asks: the date it had stays until the keep period gives a later one.' && !followBtn(1).prop('hidden'), hint(1));
    setInput(form(1).find('.journal-doc-date')[0], '2036-05-01');
    ok('FS-keep-over-later', keepDate(1).day() === '2041-05-01' && hint(1) === 'Kept until ' + filesDay('2041-05-01') + ', as its type says: 5 years from the document\'s date.' && followBtn(1).prop('hidden'), keepDate(1).day() + ' ' + hint(1));
    await save(1); ok('FS-keep-over-later-body', b.retain_until === 'rule', JSON.stringify(b));
    _filesInfo.meta['301'] = m; paint(); openDet(1);
    setInput(form(1).find('.journal-doc-date')[0], '2036-05-01'); setInput(form(1).find('.journal-doc-date')[0], '2026-06-01'); document.activeElement.blur(); flPaintList();
    ok('FS-keep-over-back', keepDate(1).day() === '2040-01-01' && /^Kept longer than its type asks/.test(hint(1)), keepDate(1).day() + ' ' + hint(1));
    await save(1); ok('FS-keep-over-body', b.retain_until === '2040-01-01' && b.was.retain_until === '2040-01-01' && b.doc_date === '2026-06-01', JSON.stringify(b));
    _filesInfo.meta['301'] = m; paint(); openDet(1); followBtn(1).trigger('click');
    ok('FS-keep-over-follow', keepDate(1).day() === '2031-03-01' && _fl.det['1'].ka === '1', keepDate(1).day());
    await save(1); ok('FS-keep-over-follow-body', b.retain_until === 'rule', JSON.stringify(b));
    _filesInfo.meta['301'] = $.extend({}, m, { k: FV, t: 'Memo', g: '' }); paint(); openDet(1);
    ok('FS-keep-over-forever', form(1).find('.jf-keep-fv').prop('checked') && /^Kept longer than its type asks/.test(hint(1)), hint(1));
    setInput(form(1).find('.journal-doc-date')[0], '2026-07-01');
    await save(1); ok('FS-keep-over-forever-body', b.retain_until === 'forever' && b.was.retain_until === 'forever', JSON.stringify(b));
    // someone else changed the date it is kept to, and the reader its own date: both stand
    _filesInfo.meta['301'] = { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: '2031-03-01', kr: 1, ad: '2026-12-11' }; paint(); openDet(1);
    setInput(form(1).find('.journal-doc-date')[0], '2026-07-01');
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', file_id: 301, meta: { v: 1, up: 'kim', t: 'Cert', g: 'HR', d: '2026-03-01', k: FV, ad: '2026-12-11' }, message: 'x' } }; };
    await save(1);
    ok('FS-keep-409', form(1).find('.jf-keep-fv').prop('checked') && form(1).find('.journal-doc-date').day() === '2026-07-01' && /keep-until date 2031-03-01 to permanent/.test(form(1).find('.jf-det-note').text()), form(1).find('.jf-det-note').text());
    T.reply = function () { return SAVED; };
    await save(1); ok('FS-keep-409-second', b.retain_until === 'forever' && b.was.retain_until === 'forever' && b.doc_date === '2026-07-01', JSON.stringify(b));
    // one who may not set it: nothing of it is sent, nor compared
    kbase(); _filesInfo.settings.can_edit = false; T.me = 'kim'; T.admin = false; paint(); openDet(1);
    await save(1); ok('FS-keep-not-editor', !('retain_until' in b) && !('retain_until' in b.was) && b.was.doc_type === 'Cert', JSON.stringify(b));
    T.me = 'me';
}
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
wireFilesMenu(); wireFilesTab(); wireFilesLive(); wireFilesDoc();   // the page's own handlers, once, as its start-up does
runLine().then(runDetails).then(runSettings).then(runWords).then(runDetKeep).then(runRelease).then(runFsKeep)
    .catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(finish);
