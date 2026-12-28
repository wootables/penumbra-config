// jfdoc: the Files tab's document types, expiry dates, versions and settings box (lifted whole from the staged
// penumbra_journal.js), and main.js's note-box type row, driven through their own controls against a fake $.ajax.
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var T = { me: 'me', admin: false, loads: 0, rowChanged: 0, syncs: 0, statuses: [], tabs: [], ajax: [], reply: null };
function lastStatus() { return T.statuses.length ? T.statuses[T.statuses.length - 1] : [null, '']; }
function dayPlus(n) {
    var t = filesToday().split('-'), d = new Date(Date.UTC(+t[0], +t[1] - 1, +t[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
function note(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'me', AUTHOR_NAME: '', CREATED_AT: '2026-12-1' + (id % 10) + ' 10:00:00', NOTE_TEXT: 'note ' + id }, o || {}); }
function withFile(n, name, size, mime, fid) { n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime; n.ATTACH_FILE_ID = fid ? String(fid) : null; n.ATTACH_SHA256 = 'cd'.repeat(32); return n; }
// $.ajax: T.reply(rec) answers {ok: json} or {fail: status, json}; each request kept in T.ajax
$.ajax = function (o) {
    var rec = { url: o.url || '', method: o.method || 'GET', data: o.data, o: o };
    T.ajax.push(rec);
    var d = $.Deferred();
    setTimeout(function () {
        var r = T.reply ? T.reply(rec) : { ok: { status: 'success' } };
        if (r.fail !== undefined) d.reject({ status: r.fail, responseJSON: r.json || null, responseText: JSON.stringify(r.json || {}), getResponseHeader: function (h) { return (r.hdr || {})[h] || null; } }, 'error');   // (fsweep) fail 0: no answer
        else d.resolve(r.ok, 'success');
    }, T.delay ? T.delay(rec) : 1);
    var p = d.promise();
    p.abort = function () { };
    return p;
};
function lastAjax() { return T.ajax[T.ajax.length - 1]; }
function body(rec) { try { return JSON.parse(rec.data); } catch (e) { return null; } }
function fdObj(fd) { var o = {}; fd.forEach(function (v, k) { o[k] = (v instanceof File) ? { file: v.name, size: v.size } : v; }); return o; }
window.PenumbraPeople = {
    search: function (term, done) { T.searched = term; done([{ username: 'PPan', name: 'Peter Pan', value: 'ppan@ncsu.edu' }, { name: 'No Id', value: 'x@y.org' }]); },
    rowHtml: function (it) { return '<div class="pnb-person">' + esc(it.name) + ' ' + esc(it.username) + '</div>'; },
    rowLabel: function (it) { return it.name + ', ' + it.username; },
    pillHtml: function (o) {
        var at = ''; Object.keys(o.attrs || {}).forEach(function (k) { at += ' ' + k + '="' + esc(o.attrs[k]) + '"'; });
        return '<div class="pnb-pill' + (o.cls ? ' ' + o.cls : '') + '"' + at + (o.title ? ' title="' + esc(o.title) + '"' : '') + '><span class="pnb-pill-name">' + esc(o.label) + '</span>'
            + (o.id ? '<span class="pnb-pill-id">' + esc(o.id) + '</span>' : '') + '<button type="button" class="pnb-pill-x ' + (o.rm || '') + '" aria-label="Remove ' + esc(o.label) + '">&times;</button></div>';
    }
};
function item(id) { return $('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }
function ids() { return $('#jfLiveList .jf-file').map(function () { return this.getAttribute('data-note-id'); }).get().join(','); }
function TYPES() { return [{ name: 'Training cert', group: 'HR', months: 12 }, { name: 'Badge', group: '', months: null }, { name: 'Clearance', group: 'HR', months: 36 }]; }
function base() {
    notesCache = [
        withFile(note(1, { CREATED_BY: 'kim', AUTHOR_NAME: 'Kim Doe' }), 'cert.pdf', 3000, 'application/pdf', 201),
        withFile(note(2, { CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park' }), 'badge.pdf', 1000, 'application/pdf', 202),
        withFile(note(3, { CREATED_BY: 'me' }), 'old.txt', 500, 'text/plain', 203),
        withFile(note(4, { CREATED_BY: 'lee' }), 'plain.txt', 400, 'text/plain', 204),
        withFile(note(5, { CREATED_BY: 'kim' }), 'soon.pdf', 600, 'application/pdf', 205),
        withFile(note(6, { CREATED_BY: 'lee' }), 'legacy.txt', 300, 'text/plain', 0)
    ];
    installedState = true;
    _filesInfo = { kept_days: 30, deleted: 0, zip: { max_files: 500, max_bytes: 104857600 }, history: false, types: TYPES(),
        settings: { can_edit: false, versions_max: 50, warn_days: 30 },
        meta: {
            '201': { v: 3, up: 'lee', at: '2026-12-18 09:00:00', up1: 'kim', t: 'Training cert', g: 'HR', d: '2026-03-01', e: dayPlus(-5),
                vs: [{ id: 190, v: 2, name: 'cert v2.pdf', mime: 'application/pdf', size: 2900, sha256: 'ab'.repeat(32), by: 'lee', at: '2026-06-01 10:00:00' },
                     { id: 180, v: 1, name: 'cert <b>1</b>.pdf', mime: 'application/pdf', size: 2800, sha256: 'ef'.repeat(32), by: 'kim', at: '2026-03-02 10:00:00' }] },
            '202': { v: 1, up: 'lee', t: 'Badge', e: dayPlus(0) },
            '203': { v: 1, up: 'me', t: 'Old type', g: 'Gone', d: '2025-01-01' },
            '205': { v: 1, up: 'kim', e: dayPlus(10) }
        } };
    _fl = flFresh();
    T.me = 'me'; T.admin = false;
}
function paint() { renderFilesTab(); }
function view(v) { $('#jfView-' + v).trigger('click'); }   // (2026-12-24, frows) the tab's views
function facts(id) { return item(id).find('.jf-facts').text(); }
function more(id) { return document.activeElement === item(id).find('.jf-more-btn')[0]; }   // the reader is on the menu's button: what was picked in it is done
function setInput(el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
function setSelectByName(sel, name) {
    for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].getAttribute('data-name') === name || (name === '' && sel.options[i].value === '')) { sel.selectedIndex = i; break; } }
    sel.dispatchEvent(new Event('change', { bubbles: true }));
}
function pickFile(input, file) { var dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); }

// ---- D: main.js - the month count as the server's, the type picker, the note box's row
function runDoc() {
    var bad = VEC.filter(function (v) { return P.journalAddMonths(v[0], v[1]) !== v[2]; });
    ok('D-vec', VEC.length === 99 && !bad.length, bad.slice(0, 3).map(function (v) { return v.join(' ') + ' got ' + P.journalAddMonths(v[0], v[1]); }).join('; '));
    ok('D-vec-bad-input', P.journalAddMonths('2026-1-5', 3) === '' && P.journalAddMonths('', 3) === '' && P.journalAddMonths('2026-01-05', 0) === '' && P.journalAddMonths('2026-01-05', -2) === '');
    ok('D-months-words', P.journalDocMonthsWords(1) === '1 month' && P.journalDocMonthsWords(12) === '1 year' && P.journalDocMonthsWords(36) === '3 years' && P.journalDocMonthsWords(18) === '18 months' && P.journalDocMonthsWords(0) === '');
    var $s = $('<select>' + P.journalDocOptionsHtml([{ name: 'Z <b>', group: 'G2', months: 6 }, { name: 'A', group: '' }, { name: 'B', group: 'G1', months: 24 }, { name: 'C', group: 'G2' }, { name: 'Old', group: 'G1', off: true }],
        { name: 'c', group: 'g2' }) + '</select>');
    var labels = $s.find('option').map(function () { return $(this).parent().is('optgroup') ? $(this).parent().attr('label') + '/' + $(this).text() : $(this).text(); }).get().join('|');
    ok('D-opt-order', labels === 'None|A|G2/Z <b> (6 months)|G2/C|G1/B (2 years)|G1/Old (no longer on the list)', labels);
    ok('D-opt-selected', $s.find('option:selected').attr('data-name') === 'C' && $s.find('option:selected').attr('data-group') === 'G2', $s.find('option:selected').text());
    ok('D-opt-data', $s.find('option[data-name="Z <b>"]').attr('data-months') === '6' && $s.find('option[data-name="A"]').attr('data-months') === undefined && $s.find('option').first().val() === '');
    ok('D-opt-escaped', $s.html().indexOf('<b>') < 0 && $s.html().indexOf('Z &lt;b&gt;') >= 0);
    // the note box's row: only while the report has types
    var $sel = $('#composer .journal-attach-selected');
    P.journalDocTypesSet([]);
    $sel.html('<span class="journal-attach-pill">x.pdf</span>');
    window.__docRowAdd($sel);
    ok('D-row-no-types', !$sel.find('.journal-docrow').length);
    P.journalDocTypesSet([{ name: 'Training cert', group: 'HR', months: '12' }, { name: '', group: 'x' }, null, { name: 'Badge' }, { name: 'Clearance', group: 'HR', months: 36 }]);
    ok('D-types-set', JSON.stringify(P.journalDocTypesGet()) === JSON.stringify([{ name: 'Training cert', group: 'HR', months: 12 }, { name: 'Badge', group: '', months: null }, { name: 'Clearance', group: 'HR', months: 36 }]), JSON.stringify(P.journalDocTypesGet()));
    window.__docRowAdd($sel);
    var row = $sel.find('.journal-docrow')[0], sel = row && row.querySelector('.journal-doc-type'), dd = row && row.querySelector('.journal-doc-date'), ex = row && row.querySelector('.journal-doc-exp'), hint = row && row.querySelector('.journal-doc-hint');
    ok('D-row', !!row && $sel.find('.journal-attach-pill').length === 1 && sel.options.length === 4 && !$(ex).day(), row && row.outerHTML.slice(0, 120));
    var fd = new FormData(); P.journalDocAppend(fd, document.getElementById('composer'));
    ok('D-append-none', JSON.stringify(fdObj(fd)) === '{}', JSON.stringify(fdObj(fd)));
    setSelectByName(sel, 'Training cert');
    ok('D-sync-type', $(ex).day() === P.journalAddMonths(filesToday(), 12) && ex.getAttribute('data-auto') === '1' && hint.textContent === 'Expires 1 year after today.', $(ex).day() + ' ' + hint.textContent);
    setInput(dd, '2026-03-01');
    ok('D-sync-date', $(ex).day() === '2027-03-01' && hint.textContent === 'Expires 1 year after its date.', $(ex).day() + ' ' + hint.textContent);
    setSelectByName(sel, 'Clearance');
    ok('D-sync-type2', $(ex).day() === '2029-03-01' && ex.getAttribute('data-auto') === '1', $(ex).day());
    setSelectByName(sel, 'Badge');
    ok('D-sync-no-months', $(ex).day() === '' && ex.getAttribute('data-auto') === '' && hint.textContent === '', $(ex).day() + '/' + ex.getAttribute('data-auto'));
    setInput(ex, '2030-05-05');
    ok('D-sync-typed', ex.getAttribute('data-auto') === '0' && hint.textContent === '');
    setInput(dd, '2026-04-01');
    ok('D-sync-typed-stays', $(ex).day() === '2030-05-05');
    setSelectByName(sel, 'Badge');
    ok('D-sync-typed-no-months-stays', $(ex).day() === '2030-05-05' && ex.getAttribute('data-auto') === '0');
    setSelectByName(sel, 'Training cert');
    ok('D-sync-type-wins', $(ex).day() === '2027-04-01' && ex.getAttribute('data-auto') === '1', $(ex).day());
    fd = new FormData(); P.journalDocAppend(fd, document.getElementById('composer'));
    ok('D-append', JSON.stringify(fdObj(fd)) === JSON.stringify({ doc_type: 'Training cert', doc_group: 'HR', doc_date: '2026-04-01', expires_on: '2027-04-01' }), JSON.stringify(fdObj(fd)));
    setInput(ex, '2031-06-30');
    setInput(dd, '2026-05-01');
    ok('D-sync-typed-stays-months', $(ex).day() === '2031-06-30' && ex.getAttribute('data-auto') === '0' && hint.textContent === '', $(ex).day() + '/' + ex.getAttribute('data-auto'));
    setSelectByName(sel, '');
    setInput(dd, '');
    setInput(ex, '2031-01-01');
    fd = new FormData(); P.journalDocAppend(fd, document.getElementById('composer'));
    ok('D-append-exp-only', JSON.stringify(fdObj(fd)) === JSON.stringify({ expires_on: '2031-01-01' }), JSON.stringify(fdObj(fd)));
    ex.setAttribute('data-auto', '');
    setSelectByName(sel, 'Badge');
    ok('D-sync-prefilled-stays', $(ex).day() === '2031-01-01' && ex.getAttribute('data-auto') === '', $(ex).day() + '/' + ex.getAttribute('data-auto'));
    $sel.empty();
    fd = new FormData(); P.journalDocAppend(fd, document.getElementById('composer'));
    ok('D-append-gone', JSON.stringify(fdObj(fd)) === '{}', 'the row went with the pill');
    return Promise.resolve();
}

// ---- F: the list - types, dates, versions, who may change them, Show, the expiry sort
function runList() {
    base();
    wireFilesMenu(); wireFilesTab(); wireFilesLive(); wireFilesDoc();
    paint();
    ok('F-badge', item(1).find('.jf-chipline .jf-type').text() === 'Training cert' && item(1).find('.jf-type').attr('title') === 'Document type: HR · Training cert' && item(2).find('.jf-type').text() === 'Badge' && !item(4).find('.jf-type').length, item(1).find('.jf-chipline').html());
    _filesInfo.types.push({ name: 'Training cert', group: 'Lab', months: null }); flPaintList();   // (frows) its group is in its tip, and beside it only where two types have one name
    ok('F-badge-two-of-a-name', item(1).find('.jf-type').text() === 'HR · Training cert' && item(2).find('.jf-type').text() === 'Badge', item(1).find('.jf-type').text());
    _filesInfo.types.pop(); flPaintList();
    ok('F-exp-expired', item(1).find('.jf-chipline .jf-exp.is-expired').text() === 'Expired ' + dayPlus(-5) && item(1).find('.jf-exp').attr('title') === 'Expired ' + dayPlus(-5) + ' (5 days ago)' && item(1).hasClass('is-exp-expired'), item(1).find('.jf-exp').text());
    ok('F-dated', facts(1) === 'Lee Park · 2026-12-18 · dated 2026-03-01 · version 3, 2 earlier', facts(1));   // who added its newest version, and when
    ok('F-exp-today', item(2).find('.jf-chipline .jf-exp.is-today').text() === 'Expires today' && item(2).find('.jf-exp').attr('title') === 'Expires today, ' + dayPlus(0) && item(2).hasClass('is-exp-today'), item(2).find('.jf-exp').text());
    ok('F-exp-soon', item(5).find('.jf-chipline .jf-exp.is-soon').text() === 'Expires in 10 days' && item(5).find('.jf-exp').attr('title') === 'Expires ' + dayPlus(10) + ' (in 10 days)' && item(5).hasClass('is-exp-soon'), item(5).find('.jf-exp').text());
    var short = [-1, 1, 31, -400].map(function (n) { _filesInfo.meta['205'].e = dayPlus(n); flPaintList(); return item(5).find('.jf-chipline .jf-exp').text() + '/' + item(5).find('.jf-facts .jf-exp').text() + '/' + item(5).find('.jf-exp').attr('title'); });
    ok('F-exp-words', short.join('|') === ['Expired yesterday//Expired ' + dayPlus(-1) + ' (yesterday)', 'Expires tomorrow//Expires ' + dayPlus(1) + ' (tomorrow)', '/expires ' + dayPlus(31) + '/Expires ' + dayPlus(31) + ' (in 31 days)', 'Expired ' + dayPlus(-400) + '//Expired ' + dayPlus(-400) + ' (400 days ago)'].join('|'), short.join('|'));   // (frows) far off: a fact, no badge
    _filesInfo.meta['205'].e = dayPlus(10); flPaintList();
    ok('F-dated-only', facts(3) === 'You · 2026-12-13 · dated 2025-01-01' && !item(3).is('[class*="is-exp-"]'), facts(3));
    ok('F-no-meta', facts(4) === 'lee · 2026-12-14' && facts(6) === 'lee · 2026-12-16' && !item(4).find('.jf-badge').length, facts(4) + ' / ' + facts(6));   // (no name on the note: the Unity ID)
    ok('F-ver-line', item(1).find('.jf-by').attr('title') === 'Version 3 added by Lee Park, 2026-12-18 09:00:00\nThe first by Kim Doe, 2026-12-11 10:00:00' && item(1).find('.jf-vers-btn').attr('aria-label') === '2 earlier versions of cert.pdf' && !item(2).find('.jf-vers-btn').length && !/version/.test(facts(2)), item(1).find('.jf-by').attr('title'));
    item(1).find('.jf-vers-btn').trigger('click');
    var $v = item(1).find('.jf-vers li');
    ok('F-vers-open', $v.length === 2 && item(1).find('.jf-vers-btn').attr('aria-expanded') === 'true' && document.activeElement === item(1).find('.jf-vers-btn')[0], $v.length);
    ok('F-vers-links', $v.eq(0).find('a.journal-attach-chip').attr('href') === 'manage_journal.php?action=attachment&note_id=1&vid=190'
        && $v.eq(1).find('a').attr('href') === 'manage_journal.php?action=attachment&note_id=1&vid=180' && !$v.find('a').hasClass('is-image'), $v.eq(0).find('a').attr('href'));
    ok('F-vers-text', $v.eq(0).text() === 'Version 2 cert v2.pdf2.8 KB added by Lee Park, 2026-06-01' && $v.eq(0).find('.jf-ver-by').attr('title') === '2026-06-01 10:00:00' && $v.eq(1).find('.journal-attach-name').text() === 'cert <b>1</b>.pdf' && !$v.find('.journal-attach-name b').length
        && /SHA-256: abab/.test($v.eq(0).find('a').attr('title')), $v.eq(0).text());
    paint();
    ok('F-vers-kept', item(1).find('.jf-vers li').length === 2, 'drawn again: still open');
    item(1).find('.jf-vers-btn').trigger('click');
    ok('F-vers-close', !item(1).find('.jf-vers').length && item(1).find('.jf-vers-btn').attr('aria-expanded') === 'false');
    // who may change a file (as journalFileCanEdit): its note's author, whoever added this version or the first, editors, admins
    var who = function () { return $('#jfLiveList .jf-file').filter(function () { return $(this).find('.jf-det-btn').length; }).map(function () { return this.getAttribute('data-note-id'); }).get().join(','); };
    ok('F-can-me', who() === '3', who());
    T.me = 'kim'; flPaintList();
    ok('F-can-kim', who() === '1,5', who() + ' (1: first version hers; 5: her note)');
    T.me = 'LEE'; flPaintList();
    ok('F-can-lee', who() === '1,4,2', who() + ' (1: newest version his; case ignored; 6: not in the store)');
    _filesInfo.meta['201'].up1 = 'pat'; T.me = 'pat'; flPaintList();
    ok('F-can-first-uploader', who() === '1', who() + ' (1: its first version pat\'s; the note kim\'s, the newest version lee\'s)');
    _filesInfo.meta['201'].up1 = 'kim';
    T.me = 'me'; _filesInfo.settings.can_edit = true; flPaintList();
    ok('F-can-editor', who() === '1,5,4,3,2', who());   // (frows) newest first by the day the row shows: its newest version's
    _filesInfo.settings.can_edit = false; T.admin = true; flPaintList();
    ok('F-can-admin', who() === '1,5,4,3,2' && item(1).find('.jf-nv-btn').length === 1, who());
    T.admin = false; flPaintList();
    var its = function (id) { return item(id).find('.jf-actions > button').map(function () { return $(this).text() || this.getAttribute('aria-label'); }).get().join('|') + ' > ' + item(id).find('.jf-menu .jf-mi').map(function () { return $(this).text(); }).get().join('|'); };
    ok('F-nv-btn', its(3) === 'Show note|More for old.txt > Show note|Edit details|New version', its(3));   // (frows) the menu; its Show note is for a phone
    ok('F-no-menu', its(2) === 'Show note > ', its(2));   // nothing to do with it: no button for a menu
    var keepVs = _filesInfo.meta['201'].vs;
    _filesInfo.meta['201'].vs = new Array(49).fill(keepVs[0]);
    T.me = 'kim'; flPaintList();
    ok('F-nv-max', item(1).find('.jf-det-btn').length === 1 && item(1).find('.jf-nv-btn').length === 0, 'at 50 versions: no New version');
    _filesInfo.meta['201'].vs = keepVs; T.me = 'me'; flPaintList();
    // the filter reads the type; Show
    $('#jfFilter').val('training').trigger('input');
    return wait(200).then(function () {
        ok('F-hay-type', ids() === '1', ids());
        $('#jfFilter').val('').trigger('input');
        return wait(200);
    }).then(function () {
        var $sh = $('#jfShow');
        var vals = $sh.find('option').map(function () { return this.value; }).get();
        ok('F-show-options', !$sh.prop('hidden') && vals.join('|') === '|x:due|x:expired|x:any|x:none|t:\u001fbadge|t:gone\u001fold type|t:hr\u001ftraining cert|t:', vals.join('|').replace(/\x1F/g, '^'));
        ok('F-show-labels', $sh.find('option[value="x:due"]').text() === 'Expired, or expiring within 30 days' && $sh.find('optgroup[label="Document type"] option').first().text() === 'Badge');
        var show = function (v) { $sh.val(v).trigger('change'); return ids(); };
        ok('F-show-due', show('x:due') === '1,5,2', ids());
        ok('F-show-zip', $('#jfZipBtn').text() === 'Download these 3' && $('#jfFound').text() === '3 of 6', $('#jfZipBtn').text() + ' ' + $('#jfFound').text());
        ok('F-show-expired', show('x:expired') === '1', ids());
        ok('F-show-any', show('x:any') === '1,5,2', ids());
        ok('F-show-none', show('x:none') === '6,4,3', ids());
        ok('F-show-type', show('t:hr\x1Ftraining cert') === '1', ids());
        ok('F-show-notype', show('t:') === '6,5,4', ids());
        $('#jfFilter').val('plain.txt').trigger('input');   // ('plain' alone: text/plain, legacy.txt too)
        return wait(200);
    }).then(function () {
        ok('F-show-and-filter', ids() === '4', ids());
        $('#jfFilter').val('zzz').trigger('input');
        return wait(200);
    }).then(function () {
        ok('F-show-empty-q', /No files match .zzz. among the ones Show picks\./.test($('#jfLiveList').text()), $('#jfLiveList').text());
        $('#jfFilter').val('').trigger('input');
        return wait(200);
    }).then(function () {
        $('#jfShow').val('x:expired').trigger('change');
        _filesInfo.meta['201'].e = dayPlus(400);   // no file expired any more: the pick still stands (x:expired is always offered while any file has a date)
        flPaintList();
        ok('F-show-nothing', /No files: Show is set to .Expired.\./.test($('#jfLiveList').text()), $('#jfLiveList').text());
        _filesInfo.meta = {};   // no file with a type or a date: Show goes, and its pick with it
        _fl.rows = null;
        flPaintList();
        ok('F-show-gone', $('#jfShow').prop('hidden') && _fl.show === '' && ids() === '6,5,4,3,2,1', ids());
        base(); paint();
        $('#jfSort').val('exp').trigger('change');
        ok('F-sort-exp', ids() === '1,2,5,6,4,3', ids());
        $('#jfSort').val('new').trigger('change');
        ok('F-sort-type-label', $('#jfSort option[value="type"]').text() === 'File type' && $('#jfSort option[value="exp"]').text() === 'Expires soonest');
        ok('F-order', $('#jfDelWrap').next()[0] === $('#jfSetWrap')[0] && $('#jfSetWrap').next()[0] === $('#jfHoldWrap')[0] && $('#jfZipLine').next()[0] === $('#jfUpLine')[0]);
    });
}

// ---- G: Edit details
function runDetails() {
    base(); paint();
    T.ajax = []; T.statuses = [];
    item(3).find('.jf-det-btn').trigger('click');
    var $f = item(3).find('.jf-docform'), sel = $f.find('.journal-doc-type')[0];
    ok('G-open', $f.length === 1 && item(3).find('.jf-det-btn').attr('aria-expanded') === 'true' && document.activeElement === sel, $f.length);
    ok('G-own-type', $(sel).find('option:selected').text() === 'Old type (no longer on the list)' && $(sel).find('option:selected').parent().attr('label') === 'Gone'
        && $f.find('.journal-doc-date').day() === '2025-01-01' && $f.find('.journal-doc-exp').day() === '' && $f.find('.journal-doc-exp').attr('data-auto') === '', $(sel).find('option:selected').text());
    setSelectByName(sel, 'Training cert');
    ok('G-auto', $f.find('.journal-doc-exp').day() === '2026-01-01' && $f.find('.journal-doc-hint').text() === 'Expires 1 year after its date.', $f.find('.journal-doc-exp').day());
    flPaintList();   // drawn again (a filter typed, a note posted): the form as it was
    $f = item(3).find('.jf-docform');
    ok('G-draft', $f.find('.journal-doc-type option:selected').attr('data-name') === 'Training cert' && $f.find('.journal-doc-exp').day() === '2026-01-01' && $f.find('.journal-doc-exp').attr('data-auto') === '1'
        && $f.find('.journal-doc-hint').text() === 'Expires 1 year after its date.', $f.find('.journal-doc-type option:selected').text());
    setInput($f.find('.journal-doc-exp')[0], '2024-01-01');   // before its date
    $f.find('.jf-det-save').trigger('click');
    ok('G-bad-dates', T.ajax.length === 0 && lastStatus()[0] === 'warn' && /cannot expire before/.test(lastStatus()[1]), lastStatus().join(' '));
    var dw = P.journalDatesWrong; P.journalDatesWrong = null; T.statuses.push(['', '']);   // (2026-12-23, fsweep) beside a main.js of before it: said all the same
    item(3).find('.jf-det-save').trigger('click');
    ok('G-bad-dates-old', T.ajax.length === 0 && lastStatus()[0] === 'warn' && /cannot expire before/.test(lastStatus()[1]), lastStatus().join(' '));
    P.journalDatesWrong = dw;
    setInput($f.find('.journal-doc-exp')[0], '2026-01-01');
    T.reply = function (rec) { return { ok: { status: 'success', changed: true, file_id: 203, meta: { v: 1, up: 'me', t: 'Training cert', g: 'HR', d: '2025-01-01', e: '2026-01-01' }, message: 'Saved.' } }; };
    $f.find('.jf-det-save').trigger('click');
    var rec = lastAjax();
    ok('G-busy', item(3).find('.jf-det-save').prop('disabled') && item(3).find('.jf-det-save').text() === 'Saving…');
    ok('G-body', rec && rec.method === 'POST' && JSON.stringify(body(rec)) === JSON.stringify({ action: 'file_details', report_id: 'rpt1', note_id: 3, doc_type: 'Training cert', doc_group: 'HR', doc_date: '2025-01-01', expires_on: '2026-01-01',
        file_id: 203, was: { doc_type: 'Old type', doc_group: 'Gone', doc_date: '2025-01-01', expires_on: '' } }), rec && rec.data);   // (2026-12-23, fsweep) what the form opened on goes with it
    return wait(30).then(function () {
        ok('G-saved', !item(3).find('.jf-docform').length && item(3).find('.jf-type').text() === 'Training cert' && _filesInfo.meta['203'].e === '2026-01-01'
            && lastStatus()[0] === 'success' && more(3), item(3).find('.jf-type').text());
        ok('G-saved-hay', flRows().filter(function (r) { return r.id === '3'; })[0].hay.indexOf('training cert') >= 0);
        // nothing changed
        item(3).find('.jf-det-btn').trigger('click');
        T.reply = function () { return { ok: { status: 'success', changed: false, file_id: 203, meta: _filesInfo.meta['203'], message: 'Nothing to change.' } }; };
        item(3).find('.jf-det-save').trigger('click');
        return wait(30);
    }).then(function () {
        ok('G-unchanged', lastStatus()[0] === 'info' && lastStatus()[1] === 'Nothing to change.' && !item(3).find('.jf-docform').length, lastStatus().join(' '));
        // refused: the type gone (400) keeps the form; changed meanwhile (409) reads the list again
        item(3).find('.jf-det-btn').trigger('click');
        T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', message: 'The document type "X" is not on this report\'s list: pick one of its types, or none. Nothing was saved.' } }; };
        item(3).find('.jf-det-save').trigger('click');
        return wait(30);
    }).then(function () {
        ok('G-400', item(3).find('.jf-docform').length === 1 && !item(3).find('.jf-det-save').prop('disabled') && lastStatus()[0] === 'warn' && /not on this report/.test(lastStatus()[1]), lastStatus().join(' '));
        var loads = T.loads;
        T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', message: 'The file changed meanwhile.' } }; };
        item(3).find('.jf-det-save').trigger('click');
        return wait(30).then(function () { ok('G-409', T.loads === loads + 1 && !_fl.det['3'], 'loads ' + T.loads); });
    }).then(function () {
        // to none: the type and dates cleared
        paint();
        item(3).find('.jf-det-btn').trigger('click');
        var $g = item(3).find('.jf-docform');
        setSelectByName($g.find('.journal-doc-type')[0], '');
        setInput($g.find('.journal-doc-date')[0], '');
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 203, meta: null, message: 'Saved.' } }; };
        $g.find('.jf-det-save').trigger('click');
        var b = body(lastAjax());
        ok('G-none-body', b && b.doc_type === '' && b.doc_group === '' && b.doc_date === '' && b.expires_on === '', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        ok('G-none-saved', !_filesInfo.meta['203'] && !item(3).find('.jf-type').length && facts(3) === 'You · 2026-12-13', facts(3));
        // a report with no types: no picker, a word on where they are kept
        _filesInfo.types = []; _filesInfo.settings.can_edit = true;
        _fl = flFresh(); paint();
        item(4).find('.jf-det-btn').trigger('click');
        var $g = item(4).find('.jf-docform');
        ok('G-no-types', $g.length === 1 && !$g.find('.journal-doc-type').length && /no document types yet: add them under Document types, at the top of this tab\./.test($g.text()), $g.text());
        setInput($g.find('.journal-doc-exp')[0], '2027-02-02');
        T.reply = function () { return { ok: { status: 'success', changed: true, file_id: 204, meta: { v: 1, up: 'lee', e: '2027-02-02' }, message: 'Saved.' } }; };
        $g.find('.jf-det-save').trigger('click');
        var b = body(lastAjax());
        ok('G-no-types-body', b && b.doc_type === '' && b.expires_on === '2027-02-02', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        // the file's own type is kept when it is listed again with its months: the expiry from them
        base(); paint();
        T.me = 'kim'; flPaintList();
        item(1).find('.jf-det-btn').trigger('click');
        var $g = item(1).find('.jf-docform');
        ok('G-listed-type', $g.find('.journal-doc-type option:selected').text() === 'Training cert (1 year)' && $g.find('.journal-doc-exp').attr('data-auto') === '0', $g.find('.journal-doc-exp').attr('data-auto') + ' (its expiry is not 12 months from its date)');
        item(1).find('.jf-det-cancel').trigger('click');
        ok('G-cancel', !item(1).find('.jf-docform').length && !_fl.det['1'] && more(1));
        _filesInfo.meta['201'].e = '2027-03-01';   // 12 months from its date: taken as filled in
        flPaintList();
        item(1).find('.jf-det-btn').trigger('click');
        $g = item(1).find('.jf-docform');
        ok('G-auto-guess', $g.find('.journal-doc-exp').attr('data-auto') === '1' && $g.find('.journal-doc-hint').text() === 'Expires 1 year after its date.', $g.find('.journal-doc-exp').attr('data-auto'));
        setInput($g.find('.journal-doc-date')[0], '2026-05-01');
        ok('G-auto-follows', $g.find('.journal-doc-exp').day() === '2027-05-01', $g.find('.journal-doc-exp').day());
        T.me = 'me';
    });
}

// ---- H: New version
function runVersion() {
    // (polish) the sentence without a type, and without either
    base(); paint(); T.me = 'kim'; flPaintList();
    item(5).find('.jf-nv-btn').trigger('click');
    ok('H-keeps-untyped', item(5).find('.jf-nv-note').text() === 'The current version (expires ' + filesDay(dayPlus(10)) + ') is kept as an earlier version.', item(5).find('.jf-nv-note').text());
    base(); paint(); T.me = 'lee'; flPaintList();
    item(4).find('.jf-nv-btn').trigger('click');
    ok('H-keeps-plain', item(4).find('.jf-nv-note').text() === 'The current version is kept as an earlier version.', item(4).find('.jf-nv-note').text());
    base(); paint();
    T.me = 'kim'; T.ajax = []; T.statuses = []; T.loads = 0; T.rowChanged = 0;
    flPaintList();
    item(1).find('.jf-nv-btn').trigger('click');
    var $f = item(1).find('.jf-nvform');
    ok('H-open', $f.length === 1 && $f.attr('data-months') === '12' && $f.find('.journal-doc-exp').day() === P.journalAddMonths(filesToday(), 12) && $f.find('.journal-doc-exp').attr('data-auto') === '1'
        && $f.find('.journal-doc-hint').text() === 'Expires 1 year after today.' && $f.find('.jf-nv-go').prop('disabled') && document.activeElement === $f.find('.jf-nv-file')[0], $f.find('.journal-doc-exp').day());
    ok('H-keeps-words', /^It keeps the type HR · Training cert\. The current version \(expired [^)]+\) is kept as an earlier version\.$/.test($f.find('.jf-nv-note').text()) && $f.find('.jf-nv-file').attr('accept') === '.pdf,.txt,application/pdf', $f.find('.jf-nv-note').text());
    setInput($f.find('.journal-doc-date')[0], '2026-11-30');   // main.js's row: the expiry follows its type's months
    ok('H-date-auto', $f.find('.journal-doc-exp').day() === '2027-11-30', $f.find('.journal-doc-exp').day());
    pickFile($f.find('.jf-nv-file')[0], new File(['x'], 'tool.exe'));
    $f = item(1).find('.jf-nvform');
    ok('H-bad-type', /"tool\.exe" is not a type a note can carry/.test($f.find('.jf-err').text()) && $f.find('.jf-nv-go').prop('disabled') && $f.find('.journal-doc-date').day() === '2026-11-30', $f.find('.jf-err').text());
    // (jfbig) a version over 25 MB is taken (sent in pieces); over 100 MB, refused
    pickFile($f.find('.jf-nv-file')[0], new File([new Uint8Array(25 * 1048576 + 1)], 'big.pdf'));
    $f = item(1).find('.jf-nvform');
    ok('H-over-25-taken', $f.find('.jf-err').text() === '', $f.find('.jf-err').text());
    pickFile($f.find('.jf-nv-file')[0], new File([new Uint8Array(100 * 1048576 + 1)], 'huge.pdf'));
    $f = item(1).find('.jf-nvform');
    ok('H-too-big', /"huge\.pdf" is too large \(max 100 MB\)/.test($f.find('.jf-err').text()), $f.find('.jf-err').text());
    pickFile($f.find('.jf-nv-file')[0], new File([], 'empty.pdf'));
    $f = item(1).find('.jf-nvform');
    ok('H-empty', /"empty\.pdf" is empty/.test($f.find('.jf-err').text()));
    pickFile($f.find('.jf-nv-file')[0], new File(['%PDF new'], 'cert 2027.pdf', { type: 'application/pdf' }));
    $f = item(1).find('.jf-nvform');
    ok('H-picked', $f.find('.jf-nv-name').text() === 'cert 2027.pdf 8 B' && !$f.find('.jf-err').length && !$f.find('.jf-nv-go').prop('disabled') && document.activeElement === $f.find('.jf-nv-go')[0]
        && $f.find('.jf-nv-pick').text().indexOf('Choose another file') === 0, $f.find('.jf-nv-name').text());
    flPaintList();   // the list drawn again: the file picked and the dates stay
    $f = item(1).find('.jf-nvform');
    ok('H-kept', $f.find('.jf-nv-name').text() === 'cert 2027.pdf 8 B' && $f.find('.journal-doc-date').day() === '2026-11-30' && $f.find('.journal-doc-exp').day() === '2027-11-30');
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'same', message: 'That is this file\'s newest version already.' } }; };
    $f.find('.jf-nv-go').trigger('click');
    var rec = lastAjax(), fo = rec && rec.data instanceof FormData ? fdObj(rec.data) : null;
    ok('H-body', fo && JSON.stringify(fo) === JSON.stringify({ action: 'file_version', report_id: 'rpt1', note_id: '1', doc_date: '2026-11-30', expires_on: '2027-11-30', attachment: { file: 'cert 2027.pdf', size: 8 }, file_name: 'cert 2027.pdf' })   // (2026-12-23, fsweep) its name beside it
        && rec.o.contentType === false && rec.o.processData === false && typeof rec.o.xhr === 'function', JSON.stringify(fo));
    ok('H-sending', item(1).find('.jf-nv-go').text() === 'Sending…' && item(1).find('.jf-nv-go').prop('disabled') && item(1).find('.jf-nv-cancel').prop('disabled'));
    return wait(30).then(function () {
        var $g = item(1).find('.jf-nvform');
        ok('H-same', $g.length === 1 && /newest version already/.test($g.find('.jf-err').text()) && !$g.find('.jf-nv-go').prop('disabled') && T.loads === 0, $g.find('.jf-err').text());
        T.reply = function () { return { ok: { status: 'success', file_id: 300, version_no: 4, was_file_id: 201, message: 'Saved version 4 of the file. The earlier versions are kept: see "3 earlier versions" under the file.' } }; };
        $g.find('.jf-nv-go').trigger('click');
        return wait(30);
    }).then(function () {
        ok('H-saved', !_fl.nv['1'] && T.loads === 1 && T.rowChanged === 1 && lastStatus()[0] === 'success' && /Saved version 4/.test(lastStatus()[1]), lastStatus().join(' '));
        // a version raced by another, or the file gone: the list read again
        flPaintList();
        item(1).find('.jf-nv-btn').trigger('click');
        pickFile(item(1).find('.jf-nv-file')[0], new File(['abc'], 'c.pdf'));
        T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', message: 'The file changed while the new version was sent.' } }; };
        item(1).find('.jf-nv-go').trigger('click');
        return wait(30);
    }).then(function () {
        ok('H-changed', !_fl.nv['1'] && T.loads === 2 && lastStatus()[0] === 'warn' && /changed while/.test(lastStatus()[1]), lastStatus().join(' '));
        // a type with no months, or none: the expiry starts empty and the words say what the old one had
        T.me = 'me'; flPaintList();
        item(3).find('.jf-nv-btn').trigger('click');
        var $g = item(3).find('.jf-nvform');
        ok('H-no-months', $g.attr('data-months') === undefined && $g.find('.journal-doc-exp').day() === '' && /It keeps the type Gone · Old type\./.test($g.find('.jf-nv-note').text()), $g.find('.jf-nv-note').text());
        item(3).find('.jf-nv-cancel').trigger('click');
        ok('H-cancel', !item(3).find('.jf-nvform').length && more(3));
        item(3).find('.jf-nv-btn').trigger('click');
        item(3).find('.jf-more-btn').trigger('focus'); item(3).find('.jf-nv-btn').trigger('click');
        ok('H-again-into-it', item(3).find('.jf-nvform').length === 1 && document.activeElement === item(3).find('.jf-nv-file')[0]);   // (frows) picked in the menu while its form is open: into the form, which only Cancel shuts
        item(3).find('.jf-nv-cancel').trigger('click'); item(3).find('.jf-det-btn').trigger('click'); item(3).find('.jf-more-btn').trigger('focus'); item(3).find('.jf-det-btn').trigger('click');
        ok('G-again-into-it', item(3).find('.jf-docform').length === 1 && document.activeElement === item(3).find('.journal-doc-type')[0]);
        item(3).find('.jf-det-cancel').trigger('click');
    });
}

// ---- S: Document types and expiry emails
function runSettings() {
    base();
    T.ajax = []; T.statuses = [];
    paint();
    ok('S-hidden', $('#jfSetWrap').html() === '', 'a reader who is no editor');
    _filesInfo.settings.can_edit = true;
    paint(); view('set');
    ok('S-summary', /^Document types and expiry emails the report's owner, editors and administrators3 document types: Training cert, Badge, Clearance\. Nobody is told of files that expire\./.test($('#jfSetWrap').text()), $('#jfSetWrap').text());
    _filesInfo.settings.notify = ['kim', 'lee'];
    _filesInfo.types = []; paint();
    ok('S-summary-empty', /No document types yet\./.test($('#jfSetWrap').text()) && /2 people are told of files that expire: 30 days before, and on the day\./.test($('#jfSetWrap').text()), $('#jfSetWrap .jf-intro').text());
    ok('S-tab', filesTabWanted() === true);
    _filesInfo.types = TYPES(); _filesInfo.settings.notify = [];
    var GET = { status: 'success', ready: true, types: TYPES(), can_edit: true, notify: ['kim', 'gone1'], names: { kim: 'Kim Doe' }, rev: 'r4', by: 'lee', at: '2026-12-18 08:00:00',
        warn: [{ uid: 'gone1', why: 'gone' }], versions_max: 50, warn_days: 30, types_max: 100, notify_max: 50 };
    T.reply = function (rec) { return /action=files_settings/.test(rec.url) ? { ok: GET } : { ok: { status: 'error', message: '?' } }; };
    $('#jfSetWrap .jf-set-open').trigger('click');
    ok('S-loading', /Loading the document types/.test($('#jfSetWrap').text()));
    return wait(30).then(function () {
        var rec = T.ajax[T.ajax.length - 1];
        ok('S-get', rec.url === 'manage_journal.php?action=files_settings&report_id=rpt1' && rec.method === 'GET', rec.url);
        var $rows = $('#jfSetWrap .jf-t-row');
        ok('S-form', $rows.length === 3 && $rows.eq(0).find('.jf-t-name').val() === 'Training cert' && $rows.eq(0).find('.jf-t-group').val() === 'HR' && $rows.eq(0).find('.jf-t-months').val() === '12'
            && $rows.eq(1).find('.jf-t-months').val() === '' && document.activeElement === $rows.eq(0).find('.jf-t-name')[0], $rows.length);
        ok('S-pills', $('#jfSetWrap .jf-np').length === 2 && $('#jfSetWrap .jf-np[data-uid="kim"] .pnb-pill-name').text() === 'Kim Doe' && $('#jfSetWrap .jf-np[data-uid="gone1"]').hasClass('is-warn')
            && /gone1 is no longer active/.test($('#jfSetWrap .jf-np[data-uid="gone1"]').attr('title')), $('#jfSetWrap .jf-notify').html().slice(0, 200));
        ok('S-warn', /One of the people named hears of nothing:gone1 is no longer active in the campus directory\./.test($('#jfSetWrap .jf-set-warn').text()), $('#jfSetWrap .jf-set-warn').text());
        ok('S-by', $('#jfSetWrap .jf-set-by').text() === 'Last changed by Lee Park, 2026-12-18 08:00:00' && $('#jfGroupList option').length === 1);
        paint();   // the panel drawn again: the form stays as typed
        $('#jfSetWrap .jf-t-row').eq(0).find('.jf-t-name').val('Training certificate');
        paint();
        ok('S-kept', $('#jfSetWrap .jf-t-row').eq(0).find('.jf-t-name').val() === 'Training certificate');
        $('#jfSetWrap .jf-t-add').trigger('click');
        ok('S-add', $('#jfSetWrap .jf-t-row').length === 4 && document.activeElement === $('#jfSetWrap .jf-t-row').eq(3).find('.jf-t-name')[0]);
        $('#jfSetWrap .jf-t-row').eq(3).find('.jf-t-name').val('Waiver');
        $('#jfSetWrap .jf-t-row').eq(3).find('.jf-t-months').val('6');
        $('#jfSetWrap .jf-t-row').eq(1).find('.jf-t-rm').trigger('click');
        ok('S-remove', $('#jfSetWrap .jf-t-row').length === 3 && $('#jfSetWrap .jf-t-row').eq(1).find('.jf-t-name').val() === 'Clearance' && document.activeElement === $('#jfSetWrap .jf-t-row').eq(1).find('.jf-t-name')[0]);
        $('#jfSetWrap .jf-t-add').trigger('click');   // an empty row is left out of the save
        // people: typed Unity IDs (commas), an address, a name that is no Unity ID
        var inp = $('#jfSetWrap .jf-n-input')[0];
        inp.value = 'ABC, xyz@ncsu.edu ; Jane Doe, kim';
        $(inp).trigger($.Event('keydown', { key: 'Enter' }));
        ok('S-commit', $('#jfSetWrap .jf-np').map(function () { return this.getAttribute('data-uid'); }).get().join(',') === 'kim,gone1,abc,xyz' && inp.value === 'Jane Doe'
            && /"Jane Doe" is not a Unity ID/.test($('#jfSetWrap .jf-set-err').text()), $('#jfSetWrap .jf-np').map(function () { return this.getAttribute('data-uid'); }).get().join(',') + ' / ' + inp.value);
        ok('S-dupe-said', /kim is on the list already\./.test($('#jfAnnounce').text()), $('#jfAnnounce').text());
        $('#jfSetWrap .jf-set-save').trigger('click');
        ok('S-save-refused', T.ajax.length === 1, 'a name left in the box: nothing sent');
        inp.value = 'pet';
        $(inp).trigger('input');
        return wait(320);
    }).then(function () {
        var $h = $('#jfSetWrap .jf-n-hit');
        ok('S-search', T.searched === 'pet' && $h.length === 1 && $h.attr('data-uid') === 'ppan' && $h.attr('aria-label') === 'Peter Pan, PPan' && !$('#jfSetWrap .jf-n-results').prop('hidden'), $h.length);
        $('#jfSetWrap .jf-n-input').trigger($.Event('keydown', { key: 'ArrowDown' }));
        ok('S-arrow', document.activeElement === $h[0]);
        $h.trigger('click');
        ok('S-picked', $('#jfSetWrap .jf-np[data-uid="ppan"] .pnb-pill-name').text() === 'Peter Pan' && $('#jfSetWrap .jf-n-input').val() === '' && $('#jfSetWrap .jf-n-results').prop('hidden')
            && document.activeElement === $('#jfSetWrap .jf-n-input')[0]);
        $('#jfSetWrap .jf-np[data-uid="abc"] .jf-np-x').trigger('click');
        ok('S-pill-x', !$('#jfSetWrap .jf-np[data-uid="abc"]').length && /abc taken off\./.test($('#jfAnnounce').text()));
        var inp = $('#jfSetWrap .jf-n-input')[0];
        $(inp).trigger($.Event('keydown', { key: 'Backspace' }));
        ok('S-backspace', !$('#jfSetWrap .jf-np[data-uid="ppan"]').length, 'the last pill goes');
        T.reply = function (rec) {
            return { ok: { status: 'success', types: [{ name: 'Training certificate', group: 'HR', months: 12 }, { name: 'Clearance', group: 'HR', months: 36 }, { name: 'Waiver', group: '', months: 6 }],
                can_edit: true, notify: ['kim', 'gone1', 'xyz'], names: { kim: 'Kim Doe' }, rev: 'r5', by: 'me', at: '2026-12-19 12:00:00', warn: [{ uid: 'gone1', why: 'gone' }, { uid: 'xyz', why: 'directory' }], message: 'Saved.' } };
        };
        $('#jfSetWrap .jf-set-save').trigger('click');
        var rec = lastAjax();
        ok('S-body', rec.method === 'POST' && JSON.stringify(body(rec)) === JSON.stringify({ action: 'files_settings', report_id: 'rpt1', rev: 'r4',
            types: [{ name: 'Training certificate', group: 'HR', months: '12', was: { name: 'Training cert', group: 'HR' } }, { name: 'Clearance', group: 'HR', months: '36' }, { name: 'Waiver', group: '', months: '6' }],   // (2026-12-23, fsweep) was: a rename
            notify: ['kim', 'gone1', 'xyz'] }), rec.data);
        ok('S-saving', $('#jfSetWrap .jf-set-save').prop('disabled') && $('#jfSetWrap .jf-set-save').text() === 'Saving…');
        return wait(30);
    }).then(function () {
        ok('S-saved', /3 document types: Training certificate, Clearance, Waiver\. 3 people are told/.test($('#jfSetWrap .jf-intro').text()) && /2 of the people named hear of nothing/.test($('#jfSetWrap .jf-set-warn').text())
            && /xyz is not in the campus directory\./.test($('#jfSetWrap .jf-set-warn').text()) && $('#jfSetWrap .jf-set-msg').text() === 'Saved.' && document.activeElement === $('#jfSetWrap .jf-set-open')[0], $('#jfSetWrap').text());
        ok('S-applied', _filesInfo.types.length === 3 && _filesInfo.settings.rev === 'r5' && P.journalDocTypesGet().map(function (t) { return t.name; }).join(',') === 'Training certificate,Clearance,Waiver' && T.syncs > 0);
        ok('S-status', lastStatus()[0] === 'warn' && /<strong>2<\/strong> of the people named hear of nothing/.test(lastStatus()[1]), lastStatus().join(' '));
        // someone else saved first: theirs shown, said, to change again
        GET = $.extend({}, GET, { rev: 'r5' });
        T.reply = function (rec) { return { ok: GET }; };
        $('#jfSetWrap .jf-set-open').trigger('click');
        return wait(30);
    }).then(function () {
        T.reply = function () {
            return { fail: 409, json: { status: 'error', code: 'changed', message: 'Someone else changed this report\'s document types since you opened them, so yours were not saved.',
                settings: { types: [{ name: 'Theirs', group: '', months: null }], can_edit: true, notify: [], names: {}, rev: 'r6', by: 'kim', at: '2026-12-19 12:05:00', warn: [] } } };
        };
        $('#jfSetWrap .jf-set-save').trigger('click');
        return wait(30);
    }).then(function () {
        ok('S-409', $('#jfSetWrap .jf-t-row').length === 1 && $('#jfSetWrap .jf-t-name').val() === 'Theirs' && /Someone else changed/.test($('#jfSetWrap .jf-set-err').text())
            && _filesInfo.types[0].name === 'Theirs' && _fl.set.data.rev === 'r6' && $('#jfSetWrap .jf-set-by').text() === 'Last changed by Kim Doe, 2026-12-19 12:05:00', $('#jfSetWrap .jf-set-err').text());
        $('#jfSetWrap .jf-t-months').val('1.5');
        T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', errors: ['"Theirs" is valid for a whole number of months, 1 to 600, or has no end.'], message: 'x' } }; };
        $('#jfSetWrap .jf-set-save').trigger('click');
        var b = body(lastAjax());
        ok('S-rev-theirs', b && b.rev === 'r6', JSON.stringify(b));
        return wait(30);
    }).then(function () {
        ok('S-invalid', /"Theirs" is valid for a whole number of months, 1 to 600, or has no end\. Nothing was saved\./.test($('#jfSetWrap .jf-set-err').text()) && $('#jfSetWrap .jf-t-months').val() === '1.5'
            && !$('#jfSetWrap .jf-set-save').prop('disabled'), $('#jfSetWrap .jf-set-err').text());
        T.reply = function () { return { fail: 500, json: { status: 'error', message: 'The document types could not be saved. Nothing was changed: try again.' } }; };
        $('#jfSetWrap .jf-set-save').trigger('click');
        return wait(30);
    }).then(function () {
        ok('S-500', /could not be saved/.test($('#jfSetWrap .jf-set-err').text()) && $('#jfSetWrap .jf-t-row').length === 1);
        $('#jfSetWrap .jf-set-cancel').trigger('click');
        ok('S-cancel', !$('#jfSetWrap .jf-setbox.is-open').length && document.activeElement === $('#jfSetWrap .jf-set-open')[0]);
        // a read that fails: said, with a way out
        T.reply = function () { return { fail: 403, json: { status: 'error', message: 'You do not have access to this report.' } }; };
        $('#jfSetWrap .jf-set-open').trigger('click');
        return wait(30);
    }).then(function () {
        ok('S-get-fail', /You do not have access to this report\./.test($('#jfSetWrap').text()) && $('#jfSetWrap .jf-set-cancel').text() === 'Close', $('#jfSetWrap').text());
        $('#jfSetWrap .jf-set-cancel').trigger('click');
        // the panel opened again while a read was on its way: its answer goes nowhere
        T.reply = function () { return { ok: GET }; };
        $('#jfSetWrap .jf-set-open').trigger('click');
        _fl = flFresh(); paint();
        return wait(30).then(function () { ok('S-stale', !$('#jfSetWrap .jf-setbox.is-open').length, 'shut'); });
    }).then(function () {
        var first = null;
        T.delay = function (rec) { if (!first) { first = rec; return 80; } return 1; };
        T.reply = function (rec) { return { ok: $.extend({}, GET, { rev: rec === first ? 'rOld' : 'rNew', types: [{ name: rec === first ? 'Old answer' : 'New answer', group: '', months: null }] }) }; };
        $('#jfSetWrap .jf-set-open').trigger('click');
        flSetClose();
        $('#jfSetWrap .jf-set-open').trigger('click');
        return wait(160);
    }).then(function () {
        ok('S-stale-order', T.ajax.length >= 2 && $('#jfSetWrap .jf-t-name').length === 1 && $('#jfSetWrap .jf-t-name').val() === 'New answer' && _fl.set.data && _fl.set.data.rev === 'rNew',
            $('#jfSetWrap .jf-t-name').map(function () { return this.value; }).get().join(','));
        T.delay = null;
        flSetClose();
    });
}

// ---- K: Deleted files, history, the tab
function runMisc() {
    base();
    var h = filesItemHtml({ file_id: 9, name: 'x.pdf', size: 10, can_download: true, deleted_by: 'me', deleted_at: '2026-12-19 10:00:00', kept_until: '2027-01-18', doc_type: 'Badge', doc_group: 'Site', version_no: 3 });
    var $h = $('<ul>' + h + '</ul>');
    ok('K-deleted-type', $h.find('.jf-chipline .jf-type').text() === 'Site · Badge' && $h.find('.jf-type').attr('title') === 'Document type: Site · Badge' && /· version 3, its earlier versions kept with it/.test($h.find('.jf-meta').text()), $h.find('.jf-meta').text());
    h = filesItemHtml({ file_id: 10, name: 'p.pdf', size: 10, private: true, doc_type: 'Secret type', version_no: 1, deleted_at: '2026-12-19 10:00:00' });
    ok('K-deleted-private', h.indexOf('Secret type') < 0 && h.indexOf('version') < 0, 'a private thread\'s file: no type shown');
    var ev = flEventHtml({ kind: 'version', version: 2, by: 'lee', name: 'v2 <x>.pdf', size: 2048, at: '2026-12-19 10:00:00' });
    ok('K-hist-version', $(ev).find('.jf-ev-what').text() === 'Version 2 added by lee: v2 <x>.pdf (2.0 KB)' && ev.indexOf('<x>') < 0, $(ev).text());
    ev = flEventHtml({ kind: 'details', by: 'me', at: '2026-12-19 10:00:00', was: { doc_type: 'A', doc_group: 'G', doc_date: null, expires_on: '2026-01-01' }, now: { doc_type: 'B', doc_group: '', doc_date: '2026-02-01', expires_on: null } });
    ok('K-hist-details', $(ev).find('.jf-ev-what').text() === 'Its details changed by you: type G · A to B; dated none to 2026-02-01; expires 2026-01-01 to none', $(ev).text());
    ev = flEventHtml({ kind: 'download', by: 'kim', version: 1, at: '2026-12-19 10:00:00' });
    ok('K-hist-download-version', $(ev).find('.jf-ev-what').text() === 'Downloaded by kim (version 1)', $(ev).text());
    notesCache = []; _fl = flFresh();
    _filesInfo = { kept_days: 30, deleted: 0, types: [{ name: 'X', group: '', months: null }], settings: { can_edit: false } };
    ok('K-tab-types', filesTabWanted() === true);
    _filesInfo = { kept_days: 30, deleted: 0, types: [], settings: { can_edit: true, notify: ['kim'] } };
    ok('K-tab-notify', filesTabWanted() === true);
    _filesInfo = { kept_days: 30, deleted: 0, types: [], settings: { can_edit: true, notify: [] } };
    ok('K-tab-always', filesTabWanted() === true);   // (2026-12-26, addfiles) nothing to show yet: the first file is added there
    return Promise.resolve();
}
// (2026-12-21, jfbig) sendWithFile hands a request with its file to main.js's journalSend (a file over 25 MB goes in
// pieces first), as it is; with a main.js of before the deploy (none), the request goes as it always went
function runSend() {
    var was = P.journalSend, got = null, opts = { url: API, data: 'D' }, up = { xhr: function () { }, bind: function (j) { T.bound = j; return j; } };
    P.journalSend = function (o, f, u) { got = [o, f, u]; return 'R'; };
    var r = sendWithFile(opts, 'F', up);
    ok('S-send-through', r === 'R' && !!got && got[0] === opts && got[1] === 'F' && got[2] === up && !opts.xhr, JSON.stringify(got));
    P.journalSend = null; T.ajax = []; T.bound = null; T.reply = null;
    var o2 = { url: API, data: 'D2' }, r2 = sendWithFile(o2, 'F', up);
    ok('S-send-old-main', T.ajax.length === 1 && T.ajax[0].o === o2 && o2.xhr === up.xhr && T.bound === r2, String(T.ajax.length));
    P.journalSend = was;
    return wait(5);
}
// ---- FS (2026-12-23, fsweep): the forms of the Files tab - two people at once, dates typed in part, no answer, the panel closed meanwhile
function half(el) { return typedInPart(el); }   // (daybox) typed only in part: days_lift.py
function whole(el) { return typedNoMore(el); }
function said(re) { return re.test(lastStatus()[1]) ? '' : ' said: ' + lastStatus().join(' '); }
function toast() { return (T.toasts && T.toasts.length) ? T.toasts[T.toasts.length - 1] : ''; }
function fresh() { base(); T.ajax = []; T.statuses = []; T.toasts = []; T.loads = 0; T.rowChanged = 0; T.reply = null; T.delay = null; T.rid = null; _lostPost = null; $('#journalLightbox').show(); paint(); }
function saved203(o) { return { ok: $.extend({ status: 'success', changed: true, file_id: 203, meta: { v: 1, up: 'me', t: 'Badge', d: '2025-01-01' }, message: 'Saved.' }, o || {}) }; }
async function runFsDetails() {
    var $f, b, node, now;
    fresh();
    item(3).find('.jf-det-btn').trigger('click'); $f = item(3).find('.jf-docform');
    // a date typed only in part: nothing sent, the box as it is
    node = half($f.find('.journal-doc-date')[0]);
    $f.find('.jf-det-save').trigger('click');
    ok('FS-det-half', T.ajax.length === 0 && lastStatus()[0] === 'warn' && /“Dated”: “2\/3” is not a date from 1900 to 2100\./.test(lastStatus()[1]) && item(3).find('.journal-doc-date')[0] === node && document.activeElement === node, lastStatus().join(' '));
    whole(node);
    // someone else stored other details since the form opened: said, theirs shown where nothing was typed, and Save again goes on theirs
    setInput($f.find('.journal-doc-exp')[0], '2027-07-07');
    now = { v: 1, up: 'me', t: 'Badge', d: '2026-02-02', e: '2026-12-31' };
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', file_id: 203, meta: now, message: 'Someone else changed it.' } }; };
    $f.find('.jf-det-save').trigger('click');
    ok('FS-det-was', (b = body(lastAjax())) && b.file_id === 203 && JSON.stringify(b.was) === JSON.stringify({ doc_type: 'Old type', doc_group: 'Gone', doc_date: '2025-01-01', expires_on: '' }), JSON.stringify(b));
    await wait(30);
    $f = item(3).find('.jf-docform');
    ok('FS-det-409-kept', $f.length === 1 && $f.find('.journal-doc-exp').day() === '2027-07-07' && !$f.find('.jf-det-save').prop('disabled') && document.activeElement === $f.find('.jf-det-save')[0], $f.find('.journal-doc-exp').day());
    ok('FS-det-409-theirs', $f.find('.journal-doc-date').day() === '2026-02-02' && $f.find('.journal-doc-type option:selected').attr('data-name') === 'Badge', $f.find('.journal-doc-date').day());
    ok('FS-det-409-said', /changed since you opened this form: type Gone · Old type to Badge; dated 2025-01-01 to 2026-02-02; expires none to 2026-12-31\. Yours were not saved\./.test($f.find('.jf-det-note[role="alert"]').text()), $f.find('.jf-det-note').text());
    ok('FS-det-409-list', T.loads === 1 && _filesInfo.meta['203'] === now);
    T.reply = function () { return saved203({ meta: $.extend({}, now, { e: '2027-07-07' }) }); };
    $f.find('.jf-det-save').trigger('click');
    b = body(lastAjax());
    ok('FS-det-second', b && b.doc_type === 'Badge' && b.doc_date === '2026-02-02' && b.expires_on === '2027-07-07' && JSON.stringify(b.was) === JSON.stringify({ doc_type: 'Badge', doc_group: '', doc_date: '2026-02-02', expires_on: '2026-12-31' }), JSON.stringify(b));
    await wait(30);
    ok('FS-det-second-saved', !item(3).find('.jf-docform').length && lastStatus()[0] === 'success', lastStatus().join(' '));
    // what is stored now is what was typed (the save whose answer was lost): done, not a quarrel with oneself
    fresh(); item(3).find('.jf-det-btn').trigger('click'); setInput(item(3).find('.journal-doc-exp')[0], '2027-07-07');
    T.reply = function () { return { fail: 0 }; };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    ok('FS-det-noanswer', item(3).find('.journal-doc-exp').day() === '2027-07-07' && !item(3).find('.jf-det-save').prop('disabled') && lastStatus()[0] === 'warn' && /may be saved or not\. Choose Save again/.test(lastStatus()[1]), lastStatus().join(' '));
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', file_id: 203, meta: { v: 1, up: 'me', t: 'Old type', g: 'Gone', d: '2025-01-01', e: '2027-07-07' }, message: 'x' } }; };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    ok('FS-det-409-own', !item(3).find('.jf-docform').length && lastStatus()[0] === 'success' && /stored as you typed them/.test(lastStatus()[1]), lastStatus().join(' '));
    // nothing typed: said so
    fresh(); item(3).find('.jf-det-btn').trigger('click');
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', file_id: 299, meta: { v: 2, t: 'Badge' }, message: 'x' } }; };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    ok('FS-det-409-version', /This file has a new version since you opened this form.*You had changed nothing, so nothing was saved\./.test(item(3).find('.jf-det-note').text()) && _fl.det['3'].fid === 299 && _filesInfo.meta['299'].t === 'Badge', item(3).find('.jf-det-note').text());
    // saved, but not read back: the list is read, the details kept until then
    fresh(); item(3).find('.jf-det-btn').trigger('click');
    T.reply = function () { return saved203({ meta: null, meta_unread: 1 }); };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    ok('FS-det-unread', !!_filesInfo.meta['203'] && T.loads === 1 && !_fl.det['3'] && lastStatus()[0] === 'success', lastStatus().join(' '));
    // the type picked is off the list: the list as it is now, everything typed kept, the reader in that box
    fresh(); item(3).find('.jf-det-btn').trigger('click');
    setSelectByName(item(3).find('.journal-doc-type')[0], 'Badge'); setInput(item(3).find('.journal-doc-exp')[0], '2027-01-01');
    T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', field: 'doc_type', types: [{ name: 'Card', group: '', months: null }], message: 'Not on the list.' } }; };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    var $s = item(3).find('.journal-doc-type');
    ok('FS-det-types', $s.find('option').map(function () { return $(this).text(); }).get().join('|') === 'None|Card|Badge (no longer on the list)|Old type (no longer on the list)' && $s.find('option:selected').attr('data-name') === 'Badge'
        && item(3).find('.journal-doc-exp').day() === '2027-01-01' && document.activeElement === $s[0] && P.journalDocTypesGet().length === 1, $s.find('option').map(function () { return $(this).text(); }).get().join('|'));
    T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', field: 'doc_date', message: 'No such day.' } }; };
    item(3).find('.jf-det-save').trigger('click');
    await wait(30);
    ok('FS-det-field', document.activeElement === item(3).find('.journal-doc-date')[0] && !item(3).find('.jf-det-save').prop('disabled'));
    // the months of its type count from the day the file was added
    fresh(); _filesInfo.meta['204'] = { v: 1, up: 'lee', ad: '2026-05-10' }; T.me = 'lee'; paint();
    item(4).find('.jf-det-btn').trigger('click');
    setSelectByName(item(4).find('.journal-doc-type')[0], 'Training cert');
    ok('FS-det-added', item(4).find('.jf-docform').attr('data-added') === '2026-05-10' && item(4).find('.journal-doc-exp').day() === '2027-05-10' && item(4).find('.journal-doc-hint').text() === 'Expires 1 year after the day it was added.', item(4).find('.journal-doc-exp').day() + ' ' + item(4).find('.journal-doc-hint').text());
    paint(); ok('FS-det-added-kept', item(4).find('.journal-doc-exp').day() === '2027-05-10' && item(4).find('.journal-doc-hint').text() === 'Expires 1 year after the day it was added.', item(4).find('.journal-doc-hint').text());
    // its type's months changed while the form is open: the date and the words say the same; the date the file HAS stays
    document.activeElement.blur(); _filesInfo.types[0].months = 24; flPaintList();
    ok('FS-det-months', item(4).find('.journal-doc-exp').day() === '2028-05-10' && item(4).find('.journal-doc-hint').text() === 'Expires 2 years after the day it was added.', item(4).find('.journal-doc-exp').day() + ' ' + item(4).find('.journal-doc-hint').text());
    fresh(); _filesInfo.meta['201'].e = '2027-03-01'; T.me = 'kim'; paint(); item(1).find('.jf-det-btn').trigger('click');
    document.activeElement.blur(); _filesInfo.types[0].months = 24; flPaintList();
    ok('FS-det-months-own', item(1).find('.journal-doc-exp').day() === '2027-03-01' && item(1).find('.journal-doc-hint').text() === '', item(1).find('.journal-doc-exp').day() + ' ' + item(1).find('.journal-doc-hint').text());
    // a form left alone follows its file; one typed in does not
    _filesInfo.meta['201'] = { v: 4, up: 'lee', t: 'Badge', d: '2026-10-10' }; paint();
    ok('FS-det-follow', item(1).find('.journal-doc-date').day() === '2026-10-10' && item(1).find('.journal-doc-type option:selected').attr('data-name') === 'Badge' && _fl.det['1'].was.doc_date === '2026-10-10', item(1).find('.journal-doc-date').day());
    setInput(item(1).find('.journal-doc-date')[0], '2026-11-11'); _filesInfo.meta['201'] = { v: 4, up: 'lee', t: 'Badge', d: '2026-10-12' }; paint();
    ok('FS-det-follow-typed', item(1).find('.journal-doc-date').day() === '2026-11-11' && _fl.det['1'].was.doc_date === '2026-10-10', item(1).find('.journal-doc-date').day());
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', file_id: 201, meta: _filesInfo.meta['201'], message: 'x' } }; };
    item(1).find('.jf-det-save').trigger('click');
    ok('FS-det-was-opened', (b = body(lastAjax())).was.doc_date === '2026-10-10' && b.doc_date === '2026-11-11', JSON.stringify(b));   // what the form opened on, not the list as it is by now
    await wait(30);
    // 409 changed when the panel was closed before the answer: the form is thrown away when it opens again, so it is said outside of it
    var other = { v: 1, up: 'me', t: 'Badge', d: '2026-02-02' }, UNSAVED = '“old.txt”: The details of this file were changed since you opened them, so yours were not saved. Edit details shows them as they are now.';
    var late = async function (json, typed, act, ms) {
        fresh(); await wait(650); T.toasts = [];   // what the checks before it said is looked at again until then (ifPanelGoes)
        item(3).find('.jf-det-btn').trigger('click'); if (typed) setInput(item(3).find('.journal-doc-exp')[0], '2027-07-07');
        T.reply = function () { return json.ok ? json : { fail: 409, json: $.extend({ status: 'error', code: 'changed', file_id: 203, message: 'x' }, json) }; };
        item(3).find('.jf-det-save').trigger('click'); act(); await wait(ms || 30);
    };
    var shut = function () { $('#journalLightbox').hide(); }, anew = function () { _fl = flFresh(); paint(); };
    await late({ meta: other }, true, shut);
    ok('FS-det-409-closed', T.toasts.length === 1 && toast() === UNSAVED && !!_lostPost && _lostPost.kind === 'warn' && _lostPost.rid === 'rpt1' && /old\.txt/.test(_lostPost.msg) && !T.statuses.length, JSON.stringify(T.toasts));
    await late({ meta: $.extend({ e: '2027-07-07' }, { v: 1, up: 'me', t: 'Old type', g: 'Gone', d: '2025-01-01' }) }, true, shut);
    ok('FS-det-409-own-closed', toast() === '“old.txt”: The details are stored as you typed them.' && !_lostPost, toast());
    await late({ meta: other }, false, shut);
    ok('FS-det-409-untouched-closed', /You had changed nothing, so nothing was saved\.$/.test(toast()) && !_lostPost, toast());
    // ...closed right after it (the sign-in dialog clears the page): then; left open: only in the form
    await late({ meta: other }, true, function () { setTimeout(shut, 40); }, 750);
    ok('FS-det-409-cleared', T.toasts.length === 1 && toast() === UNSAVED, JSON.stringify(T.toasts));
    await late({ meta: other }, true, function () { }, 750);
    ok('FS-det-409-once', !T.toasts.length && !T.statuses.length && /Yours were not saved/.test(item(3).find('.jf-det-note').text()), JSON.stringify(T.toasts));
    // the panel closed and opened again before the answer: the form is gone, so the line names the file; with the form there it need not
    await late({ code: 'gone', message: 'Gone words.' }, true, anew);
    ok('FS-det-reopened', lastStatus().join(' ') === 'warn &ldquo;old.txt&rdquo;: Gone words.', lastStatus().join(' '));
    await late(saved203(), true, anew); ok('FS-det-reopened-saved', lastStatus()[1] === '&ldquo;old.txt&rdquo;: Saved.', lastStatus().join(' '));
    await late(saved203(), true, function () { }); ok('FS-det-there', lastStatus()[1] === 'Saved.', lastStatus().join(' '));
}
async function runFsVersion() {
    var $f, node, busy;
    var open = function (id) { item(id).find('.jf-nv-btn').trigger('click'); return item(id).find('.jf-nvform'); };
    fresh(); T.me = 'kim'; paint();
    $f = open(1); node = half($f.find('.journal-doc-date')[0]);
    pickFile($f.find('.jf-nv-file')[0], new File(['abc'], 'say "hi".pdf'));
    $f = item(1).find('.jf-nvform');
    ok('FS-nv-half-pick', $f.find('.journal-doc-date')[0] === node && /say "hi"\.pdf/.test($f.find('.jf-nv-name').text()) && !$f.find('.jf-nv-go').prop('disabled') && $f.children('.journal-doc-f').length === 2, $f.find('.jf-nv-name').text());
    $f.find('.jf-nv-go').trigger('click');
    ok('FS-nv-half', T.ajax.length === 0 && $f.find('.journal-doc-date')[0] === node && document.activeElement === node && /“Dated”: “2\/3” is not a date from 1900 to 2100\./.test(item(1).find('.jf-err[role="alert"]').text()), item(1).find('.jf-err').text());
    whole(node);
    // refused before it is sent, in the words used everywhere
    pickFile(item(1).find('.jf-nv-file')[0], new File(['abc'], 'macro.docm'));
    ok('FS-nv-refusal', item(1).find('.jf-err').text() === '"macro.docm" ' + P.journalAttachRefusal(new File(['abc'], 'macro.docm')) && /\.docm/.test(item(1).find('.jf-err').text()), item(1).find('.jf-err').text());
    // no answer: it may be there
    pickFile(item(1).find('.jf-nv-file')[0], new File(['abc'], 'c.pdf'));
    T.reply = function () { return { fail: 0 }; };
    item(1).find('.jf-nv-go').trigger('click');
    ok('FS-nv-name', fdObj(lastAjax().data).file_name === 'c.pdf');
    await wait(40);
    ok('FS-nv-noanswer', /may have been added: look at the list/.test(item(1).find('.jf-err').text()) && item(1).find('.jf-nv-name').text().indexOf('c.pdf') === 0 && T.loads === 0, item(1).find('.jf-err').text());
    await wait(2100);
    ok('FS-nv-noanswer-list', T.loads === 1 && T.rowChanged === 1 && !T.toasts.length, 'loads ' + T.loads);
    // the panel closed meanwhile: a toast with the file's name, and once more when it is opened on this report
    T.reply = function () { return { fail: 422, json: { status: 'error', message: 'The bytes do not match.' } }; };
    item(1).find('.jf-nv-go').trigger('click');
    $('#journalLightbox').hide();
    await wait(40);
    ok('FS-nv-late', toast() === '“cert.pdf”: The bytes do not match.' && !!_lostPost && /cert\.pdf/.test(_lostPost.msg) && _lostPost.rid === 'rpt1', toast());
    $('#journalLightbox').show(); T.toasts = [];
    // the sign-in dialog clears the page just after the answer: said in a toast then
    item(1).find('.jf-nv-go').trigger('click');
    await wait(40); $('#journalLightbox').hide(); await wait(700);
    ok('FS-nv-cleared', T.toasts.length === 1 && toast() === '“cert.pdf”: The bytes do not match.', JSON.stringify(T.toasts));
    $('#journalLightbox').show(); T.toasts = [];
    item(1).find('.jf-nv-go').trigger('click');
    await wait(700); ok('FS-nv-said-once', !T.toasts.length && /do not match/.test(item(1).find('.jf-err').text()), JSON.stringify(T.toasts));
    // another report in the panel by the answer: nothing of it is touched
    T.reply = function () { return { ok: { status: 'success', message: 'Saved version 4 of the file.' } }; };
    T.loads = 0; busy = _fl.nv['1'];
    item(1).find('.jf-nv-go').trigger('click');
    T.rid = 'rpt2'; T.statuses = [];
    await wait(40);
    ok('FS-nv-other-report', T.loads === 0 && _fl.nv['1'] === busy && !T.statuses.length && toast() === 'In the report you had open before: “cert.pdf”: Saved version 4 of the file.', toast());
    T.rid = null;
    // a field the server names
    fresh(); T.me = 'kim'; paint(); $f = open(1); pickFile($f.find('.jf-nv-file')[0], new File(['abc'], 'c.pdf'));
    T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', field: 'expires_on', message: 'No such day.' } }; };
    item(1).find('.jf-nv-go').trigger('click');
    await wait(40);
    ok('FS-nv-field', document.activeElement === item(1).find('.jf-nvform .journal-doc-exp')[0] && /No such day/.test(item(1).find('.jf-err').text()));
    // the months of its type changed while the form is open
    fresh(); T.me = 'kim'; paint(); open(1); document.activeElement.blur(); _filesInfo.types[0].months = 24; flPaintList();
    ok('FS-nv-months', item(1).find('.journal-doc-exp').day() === P.journalAddMonths(filesToday(), 24) && item(1).find('.journal-doc-hint').text() === 'Expires 2 years after today.', item(1).find('.journal-doc-exp').day());
    _filesInfo.types.shift(); flPaintList();
    ok('FS-nv-months-gone', item(1).find('.journal-doc-exp').day() === '' && item(1).find('.journal-doc-hint').text() === '', item(1).find('.journal-doc-exp').day());
    // the panel closed and opened again before the answer: the line names the file, whose form is gone
    var again = async function (r) {
        fresh(); T.me = 'kim'; paint(); $f = open(1); pickFile($f.find('.jf-nv-file')[0], new File(['abc'], 'c.pdf')); T.reply = function () { return r; };
        item(1).find('.jf-nv-go').trigger('click'); _fl = flFresh(); paint(); await wait(40);
    };
    await again({ fail: 409, json: { status: 'error', code: 'same', message: 'The very same bytes.' } });
    ok('FS-nv-reopened', lastStatus().join(' ') === 'error &ldquo;cert.pdf&rdquo;: The very same bytes.' && !item(1).find('.jf-nvform').length, lastStatus().join(' '));
    await again({ fail: 409, json: { status: 'error', code: 'too_many', message: 'Enough versions.' } });
    ok('FS-nv-reopened-many', lastStatus().join(' ') === 'warn &ldquo;cert.pdf&rdquo;: Enough versions.', lastStatus().join(' '));
    await again({ ok: { status: 'success', message: 'Version 4 added.' } });
    ok('FS-nv-reopened-saved', lastStatus().join(' ') === 'success &ldquo;cert.pdf&rdquo;: Version 4 added.', lastStatus().join(' '));
}
// the list drawn again while a form is being typed in
async function runFsDraw() {
    var node, li;
    fresh();
    item(3).find('.jf-det-btn').trigger('click');
    node = half(item(3).find('.journal-doc-date')[0]); node.focus(); li = item(3)[0];
    notesCache.unshift(withFile(note(7, { CREATED_BY: 'kim' }), 'newest.pdf', 10, 'application/pdf', 207)); _fl.rows = null;
    _filesInfo.meta['202'].t = 'Clearance'; _filesInfo.meta['202'].g = 'HR';
    var order = flFilter(flSorted()).map(function (r) { return r.id; }).join(',');
    paint();
    ok('FS-draw-typed', item(3)[0] === li && item(3).find('.journal-doc-date')[0] === node && document.activeElement === node, String(document.activeElement && document.activeElement.className));
    ok('FS-draw-others', ids() === order && order.indexOf('7') >= 0 && item(2).find('.jf-type').text() === 'Clearance' && item(7).length === 1, ids() + ' / ' + order);
    _fl.vers['3'] = true; _filesInfo.meta['203'].t = 'Badge'; _filesInfo.meta['203'].g = ''; paint();
    ok('FS-draw-round', item(3).find('.journal-doc-date')[0] === node && item(3).find('.jf-chipline .jf-type').text() === 'Badge' && item(3).find('.jf-docform').length === 1 && item(3).find('.jf-main > .jf-actions').length === 1 && item(3).find('.jf-main > .jf-chipline').length === 1 && item(3).find('.jf-main > .jf-meta').length === 1, item(3).find('.jf-type').text());
    // the file itself is another now: drawn anew
    notesCache.filter(function (n) { return n.ID === '3'; })[0].ATTACH_FILE_ID = '233'; _fl.rows = null; paint();
    ok('FS-draw-other-file', item(3).attr('data-file-id') === '233' && item(3).find('.journal-doc-date')[0] !== node);
    // a filter that leaves it out takes it off the list
    fresh(); item(3).find('.jf-det-btn').trigger('click'); half(item(3).find('.journal-doc-date')[0]); item(3).find('.journal-doc-date')[0].focus();
    notesCache = notesCache.filter(function (n) { return n.ID !== '3'; }); _fl.rows = null; paint();
    ok('FS-draw-gone', !item(3).length && ids().split(',').length === 5, ids());
    // the reader's place in a form that is drawn anew: its file is another now
    fresh(); item(3).find('.jf-det-btn').trigger('click'); node = item(3).find('.journal-doc-exp')[0]; node.focus();
    notesCache.filter(function (n) { return n.ID === '3'; })[0].ATTACH_FILE_ID = '233'; _filesInfo.meta['233'] = _filesInfo.meta['203']; _fl.rows = null;
    var cls = node.className; paint();
    ok('FS-draw-focus', !!cls && document.activeElement !== node && document.activeElement.className === cls && $(document.activeElement).closest('.jf-file').attr('data-note-id') === '3', cls + ' / ' + (document.activeElement && document.activeElement.className));
}
async function runFsSettings() {
    var GET = { status: 'success', ready: true, types: TYPES(), can_edit: true, notify: ['kim'], names: { kim: 'Kim Doe' }, rev: 'r4', keep: 7, keep_from: 'expiry', warn: [], types_max: 100, notify_max: 50 }, b, sent;
    var open = async function (get) { fresh(); _filesInfo.settings.can_edit = true; paint(); view('set'); T.reply = function () { return { ok: get || GET }; }; $('#jfSetWrap .jf-set-open').trigger('click'); await wait(30); };
    var err = function () { return $('#jfSetWrap .jf-set-err').text(); }, name = function (i) { return $('#jfSetWrap .jf-t-name').eq(i); };
    // renamed, put in a group, new: only the first two say what they were
    await open();
    name(0).val('Course'); $('#jfSetWrap .jf-t-group').eq(1).val('Site'); $('#jfSetWrap .jf-t-add').trigger('click'); name(3).val('Fresh');
    T.reply = function () { return { ok: $.extend({}, GET, { rev: 'r5', moved: 0, renamed: 1, orphans: [], message: 'Saved. 4 files carry the new type name.' }) }; };
    $('#jfSetWrap .jf-set-save').trigger('click');
    b = body(lastAjax());
    ok('FS-set-was', b && JSON.stringify(b.types.map(function (t) { return t.was || null; })) === JSON.stringify([{ name: 'Training cert', group: 'HR' }, { name: 'Badge', group: '' }, null, null]), JSON.stringify(b && b.types));
    await wait(30);
    ok('FS-set-renamed', T.loads === 1 && T.rowChanged === 1 && lastStatus()[1] === 'Saved. 4 files carry the new type name.' && $('#jfSetWrap .jf-set-msg').text() === 'Saved. 4 files carry the new type name.', lastStatus().join(' '));
    // the answer's words also when no date moved and nothing was renamed
    await open();
    T.reply = function () { return { ok: $.extend({}, GET, { rev: 'r5', moved: 0, renamed: 0, orphans: [{ name: 'Badge', group: '', files: 2 }], message: 'Saved. 2 files keep the type "Badge".' }) }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); await wait(30);
    ok('FS-set-message', lastStatus()[1] === 'Saved. 2 files keep the type &quot;Badge&quot;.' && T.loads === 0, lastStatus().join(' '));
    // someone else saved first, and set no keep period for files of no type: none is shown
    await open(); ok('FS-set-keep-shown', $('#jfSetWrap .jf-d-keep').val() === '7');
    T.reply = function () { return { fail: 409, json: { status: 'error', code: 'changed', message: 'Changed.', settings: { types: [{ name: 'Theirs' }], can_edit: true, notify: [], rev: 'r6' } } }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); await wait(30);
    ok('FS-set-409-keep', $('#jfSetWrap .jf-d-keep').val() === '' && name(0).val() === 'Theirs', $('#jfSetWrap .jf-d-keep').val());
    T.reply = function () { return { ok: GET }; };
    $('#jfSetWrap .jf-set-save').trigger('click');
    ok('FS-set-409-second', body(lastAjax()).keep === undefined && body(lastAjax()).rev === 'r6', lastAjax().data);
    // months that are no number
    await open(); T.ajax = [];
    var mo = half($('#jfSetWrap .jf-t-months')[0]);
    $('#jfSetWrap .jf-set-save').trigger('click');
    ok('FS-set-half', T.ajax.length === 0 && /is not finished: type a number/.test(err()) && document.activeElement === mo, err());
    // it cannot be read: said, with Try again
    fresh(); _filesInfo.settings.can_edit = true; paint(); view('set'); T.reply = function () { return { fail: 0 }; };
    $('#jfSetWrap .jf-set-open').trigger('focus').trigger('click'); await wait(30);
    ok('FS-set-unread', /could not be read/.test($('#jfSetWrap').text()) && document.activeElement === $('#jfSetWrap .jf-set-again')[0] && $('#jfSetWrap .jf-set-cancel').length === 1, $('#jfSetWrap').text());
    T.reply = function () { return { ok: GET }; };
    $('#jfSetWrap .jf-set-again').trigger('click'); await wait(30);
    ok('FS-set-again', $('#jfSetWrap .jf-t-row').length === 3 && document.activeElement === name(0)[0]);
    // no answer to a save: read again after a moment, and held against what was sent
    var look = async function (get, change) {
        await open();
        name(0).val('Two  words '); if (change) change();
        T.reply = function (rec) { return rec.method === 'POST' ? { fail: 0 } : get(); };
        $('#jfSetWrap .jf-set-save').trigger('click'); sent = body(lastAjax());
        await wait(40);
    };
    var kept = function (o) { return $.extend({}, GET, { rev: 'r9', types: [{ name: 'Two words', group: 'HR', months: 12 }, { name: 'Badge', group: '', months: null }, { name: 'Clearance', group: 'HR', months: 36 }] }, o || {}); };
    await look(function () { return { ok: kept() }; });
    ok('FS-set-look', /Looking whether it was saved/.test(err()) && $('#jfSetWrap .jf-set-save').prop('disabled') && name(0).val() === 'Two  words ', err());
    $('#jfSetWrap .jf-set-save').trigger('click');
    await wait(2100);
    ok('FS-set-look-saved', !$('#jfSetWrap .is-open').length && /No answer came back, but the document types were saved\./.test(lastStatus()[1]) && lastStatus()[0] === 'success' && _filesInfo.settings.rev === 'r9' && T.loads === 1
        && T.ajax.filter(function (r) { return r.method === 'POST'; }).length === 1, lastStatus().join(' '));
    await look(function () { return { ok: GET }; }); await wait(2100);
    ok('FS-set-look-not', err() === 'No answer came back, and the types are as they were: save again.' && name(0).val() === 'Two  words ' && !$('#jfSetWrap .jf-set-save').prop('disabled') && $('#jfSetWrap .jf-set-save').text() === 'Save', err());
    await look(function () { return { ok: kept({ keep: 3 }) }; }); await wait(2100);
    ok('FS-set-look-other', /the list is not as you typed it/.test(err()) && name(0).val() === 'Two  words ', err());
    await look(function () { return { ok: kept({ notify: [] }) }; }); await wait(2100);
    ok('FS-set-look-people', /the list is not as you typed it/.test(err()), err());
    await look(function () { return { fail: 0 }; }); await wait(2100);
    ok('FS-set-look-unread', /may have been saved/.test(err()) && name(0).val() === 'Two  words ' && !$('#jfSetWrap .jf-set-save').prop('disabled'), err());
    // the sign-in ran out: nothing to look for
    await open(); T.reply = function () { return { fail: 401, json: null, hdr: { 'X-Penumbra-Auth': 'expired' } }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); await wait(30);
    ok('FS-set-signin', /Nothing was saved: your sign-in has run out/.test(err()) && !$('#jfSetWrap .jf-set-save').prop('disabled'), err());
    // the panel closed meanwhile
    await open(); T.toasts = []; T.reply = function () { return { ok: $.extend({}, GET, { rev: 'r5', message: 'Saved.' }) }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); $('#journalLightbox').hide(); await wait(30);
    ok('FS-set-late', toast() === 'Document types and expiry emails: Saved.', toast());
    // (2026-12-24, frows) ...or the reader on another of the tab's views by then: the line says what it is about
    await open(); T.toasts = []; T.statuses = []; T.reply = function () { return { ok: $.extend({}, GET, { rev: 'r5', message: 'Saved.' }) }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); view('live'); await wait(30);
    ok('FS-set-other-view', !T.toasts.length && lastStatus().join(' ') === 'success Document types and expiry emails: Saved.' && _fl.view === 'live', lastStatus().join(' '));
    await open(); T.statuses = []; T.reply = function () { return { fail: 400, json: { status: 'error', code: 'invalid', errors: ['Bad name.'], message: 'x' } }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); view('del'); await wait(30); var elsewhere = lastStatus().join(' '); view('set');
    ok('FS-set-other-view-refused', elsewhere === 'error Document types and expiry emails: Bad name. Nothing was saved.' && err() === 'Bad name. Nothing was saved.' && !$('#jfSetWrap .jf-set-save').prop('disabled'), elsewhere + ' / ' + err());
    // ...and refused because of someone else, or because it has to be confirmed first: the form that says so is gone when the panel opens again
    var refused = async function (json, act, ms) {
        await open(); await wait(650); T.toasts = []; T.statuses = []; T.reply = function () { return { fail: 409, json: $.extend({ status: 'error' }, json) }; };
        $('#jfSetWrap .jf-set-save').trigger('click'); act(); await wait(ms || 30);
    };
    var shut = function () { $('#journalLightbox').hide(); }, stay = function () { }, about = 'Document types and expiry emails: ';
    var CHANGED = { code: 'changed', message: 'Theirs came first.', settings: { types: [{ name: 'Theirs' }], can_edit: true, notify: [], rev: 'r6' } }, EARLIER = { code: 'keep_earlier', earlier: 2, message: 'This keeps 2 files for less time.' };
    await refused(CHANGED, shut);
    ok('FS-set-409-closed', T.toasts.length === 1 && toast() === about + 'Theirs came first.' && !!_lostPost && _lostPost.kind === 'warn' && !T.statuses.length, JSON.stringify(T.toasts));
    await refused(EARLIER, shut);
    ok('FS-set-earlier-closed', T.toasts.length === 1 && toast().indexOf(about + 'Nothing was saved yet: the change would keep files for less time than now') === 0 && !!_lostPost && !T.statuses.length, JSON.stringify(T.toasts));
    await refused(EARLIER, function () { setTimeout(shut, 40); }, 750); ok('FS-set-earlier-cleared', T.toasts.length === 1 && /Nothing was saved yet/.test(toast()), JSON.stringify(T.toasts));
    await refused(EARLIER, stay, 750); ok('FS-set-earlier-once', !T.toasts.length && !T.statuses.length && $('#jfSetWrap .jf-set-anyway').length === 1, JSON.stringify(T.toasts));
    await refused(CHANGED, stay, 750); ok('FS-set-409-once', !T.toasts.length && !T.statuses.length && err() === 'Theirs came first.', JSON.stringify(T.toasts));
    // closed and opened again before the answer: the line says what it is about
    await refused({ code: 'invalid', message: 'Bad name.' }, function () { _fl = flFresh(); paint(); });
    ok('FS-set-reopened', lastStatus().join(' ') === 'warn ' + about + 'Bad name.', lastStatus().join(' '));
    await open(); T.reply = function () { return { ok: $.extend({}, GET, { rev: 'r5', message: 'Saved.' }) }; };
    $('#jfSetWrap .jf-set-save').trigger('click'); _fl = flFresh(); paint(); await wait(30);
    ok('FS-set-reopened-saved', lastStatus().join(' ') === 'success ' + about + 'Saved.', lastStatus().join(' '));
    // the words: (2026-12-27, ftidy) what one has to know to fill it in, in a line or two; the rest is in the help
    await open();
    var intros = $('#jfSetWrap .jf-intro').map(function () { return $(this).text(); }).get();
    ok('FS-set-words', intros.length === 2 && intros[0] === 'People pick one of these types for a file. Valid for fills in the day the file expires. Kept for is how long it must be kept: deleted before that, it stays in Deleted files. A file on a note is never deleted by itself.'
        && intros[1] === 'They get an email 30 days before a file expires, on the day, and once when its keep period is over. Each hears only of files they can open.', intros);
    ok('FT-set-off-list', $('#jfSetWrap .jf-t-rm').first().attr('title') === 'Take this type off the list: the files that have it keep it', $('#jfSetWrap .jf-t-rm').first().attr('title'));
}
// Escape and a file dropped, as main.js asks
async function runFsPanel() {
    var esc1 = function () { return P.journalFilesEscape(); }, $in;
    fresh(); _filesInfo.settings.can_edit = true; paint(); view('set');
    ok('FS-esc-none', esc1() === false);
    T.reply = function () { return { ok: { status: 'success', ready: true, types: TYPES(), can_edit: true, notify: [], names: {}, rev: 'r4', warn: [] } }; };
    $('#jfSetWrap .jf-set-open').trigger('click'); await wait(30);
    $in = $('#jfSetWrap .jf-n-input'); $in[0].focus(); $in.val('pet').trigger('input'); await wait(320);
    ok('FS-esc-hits', $('#jfSetWrap .jf-n-hit').length === 1 && esc1() === true && !$('#jfSetWrap .jf-n-hit').length && $in.val() === 'pet' && $('#jfSetWrap .is-open').length === 1 && document.activeElement === $in[0]);
    ok('FS-esc-typed', esc1() === false && $('#jfSetWrap .is-open').length === 1, 'a name typed: asks nothing, closes nothing');
    $in.val(''); $('#jfSetWrap .jf-t-name').eq(0).val('X');
    ok('FS-esc-changed', esc1() === false && $('#jfSetWrap .is-open').length === 1);
    $('#jfSetWrap .jf-t-name').eq(0).val('Training cert');
    ok('FS-esc-set', esc1() === true && !$('#jfSetWrap .is-open').length && document.activeElement === $('#jfSetWrap .jf-set-open')[0]);
    view('live'); item(3).find('.jf-det-btn').trigger('click');
    setInput(item(3).find('.journal-doc-date')[0], '2026-05-05'); item(3).find('.journal-doc-date')[0].focus();
    ok('FS-esc-det-typed', esc1() === false && item(3).find('.jf-docform').length === 1);
    setInput(item(3).find('.journal-doc-date')[0], '2025-01-01'); half(item(3).find('.journal-doc-exp')[0]);
    ok('FS-esc-det-half', esc1() === false && item(3).find('.jf-docform').length === 1);
    whole(item(3).find('.journal-doc-exp')[0]);
    ok('FS-esc-det', esc1() === true && !item(3).find('.jf-docform').length && more(3));
    item(3).find('.jf-nv-btn').trigger('click'); pickFile(item(3).find('.jf-nv-file')[0], new File(['abc'], 'c.pdf'));
    ok('FS-esc-nv-file', esc1() === false && item(3).find('.jf-nvform').length === 1);
    item(3).find('.jf-nv-cancel').trigger('click'); item(3).find('.jf-nv-btn').trigger('click');
    var $nvD = item(3).find('.jf-nvform .journal-doc-date'); $nvD[0].focus(); half($nvD[0]);   // (daybox)
    ok('FS-esc-nv-half', esc1() === false && item(3).find('.jf-nvform').length === 1);
    item(3).find('.jf-nv-cancel').trigger('click'); item(3).find('.jf-nv-btn').trigger('click');
    var $sso = $('<div id="ssoRefreshLightbox">sign in</div>').appendTo('body');
    ok('FS-esc-signin', esc1() === false && item(3).find('.jf-nvform').length === 1, 'the sign-in dialog over it has the key');
    $sso.remove();
    ok('FS-esc-nv', esc1() === true && !item(3).find('.jf-nvform').length && more(3));
    // a file dropped on the panel, the Notes tab open; (2026-12-26, addfiles) on the Files tab it is a file to add (client_add_tests.js has the rest)
    var $ft = $('<div id="journalTabFiles" hidden></div>').appendTo('body');
    var drop = P.journalPanelDropInput, $c = $('<div id="journalComposer"><input type="file" class="journal-attach-input"></div>').appendTo('#journalLightbox'), into = $c.find('input')[0];
    T.tabs = [];
    ok('FS-drop-peek', drop(true) === into && !T.tabs.length);
    ok('FS-drop-note', drop() === into && T.tabs.join() === 'notes', T.tabs.join());
    editTarget = { id: '1' }; ok('FS-drop-edit', drop(true) === null); editTarget = null;
    $c.css('display', 'none'); ok('FS-drop-no-box', drop(true) === null); $c.css('display', '');
    $ft.prop('hidden', false); T.tabs = []; ok('FS-drop-adds', !!$('#jfAddFile')[0] && drop(true) === $('#jfAddFile')[0] && drop() === $('#jfAddFile')[0] && !T.tabs.length, T.tabs.join());
    item(3).find('.jf-nv-btn').trigger('click');
    T.tabs = [];
    ok('FS-drop-version', drop() === item(3).find('.jf-nv-file')[0] && !T.tabs.length);
    T.me = 'me'; T.admin = true; paint(); item(2).find('.jf-nv-btn').trigger('click');
    ok('FS-drop-version-mine', drop(true) === item(2).find('.jf-nv-file')[0], 'the form the reader is in');
    _fl.nv['2'].busy = true; _fl.nv['2'].fresh = 1; paint();
    var one = drop(true) === item(3).find('.jf-nv-file')[0];
    _fl.nv['2'].busy = false; _fl.nv['3'].busy = true; _fl.nv['2'].fresh = _fl.nv['3'].fresh = 1; paint(); document.activeElement.blur();   // (2026-12-25, faultfix) after the paint, which puts the reader back in the form they were in
    ok('FS-drop-busy', one && drop(true) === item(2).find('.jf-nv-file')[0], 'never the form whose version is on its way');
    $c.remove(); $ft.remove(); T.admin = false;
}
function finish() {
    var el = document.getElementById('out');
    el.textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
runDoc().then(runList).then(runDetails).then(runVersion).then(runSettings).then(runMisc).then(runSend).then(runFsDetails).then(runFsVersion).then(runFsDraw).then(runFsSettings).then(runFsPanel)
    .catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(finish);
