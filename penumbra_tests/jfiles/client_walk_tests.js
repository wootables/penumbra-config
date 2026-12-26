// (2026-12-24, frows) A reader who does anything, in any order: hundreds of random steps in the Files tab (menus, forms, holds, the filter, ticks, the
// views, other people's changes, answers that come late or not at all), and after every one of them what must always hold: no script error, one menu
// at most, the keyboard's place never lost, what was typed still there, one view, true numbers, nothing left "Loading" or switched off. The steps
// follow from a number (a seed): a red one names its seed and its last steps, and comes back the same.
//   py -3 client_panel.py --tests client_walk_tests.js [--app <app dir>]
var wordsAt = 0; document.addEventListener('input', function (e) { if (e.target.id === 'jfFilter') wordsAt = Date.now(); }, true);
var pend = 0, _realAjax = $.ajax;
$.ajax = function (o) { pend++; var p = _realAjax(o); p.always(function () { pend--; }); return p; };
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Penumbra.journalFilesEscape()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
function key(k) { return !(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, keyCode: { ArrowDown: 40, ArrowUp: 38, Home: 36, End: 35, Escape: 27, Tab: 9, Enter: 13 }[k] || 0, bubbles: true, cancelable: true })); }
async function settle() { for (var quiet = 0, i = 0; quiet < 4 && i < 400; i++) { await wait(15); quiet = pend || $('#jfLiveList').find('.jf-nv-cancel, .jf-det-save').filter(':disabled').length || $('#jfZipBtn').text() === 'Downloading\u2026' ? 0 : quiet + 1; } }   // (a file is read before it is sent, a zip checked after: neither is a request)
function day(k) { var d = new Date(2026, 11, 24 + k); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

var MANY = 0;   // files to begin with (0: 6, 11 or 16)
async function walk(seed, steps, n) {
    n = MANY || n;
    var r = rng(seed), pick = function (a) { return a[Math.floor(r() * a.length)]; }, said = [], M = { det: {}, hold: {}, typed: false }, who = pick(['admin', 'admin', 'editor', 'reader']), next = 2000, red = 0;
    var $rows = function () { return $('#jfLiveList .jf-file:visible'); }, some = function ($x) { return $x.length ? $x.eq(Math.floor(r() * $x.length)) : $x; }, idOf = function (el) { return $(el).closest('.jf-item').attr('data-note-id'); };
    user(who); S.meta = {}; S.text = {}; S.words = { 101: 'zebra crossing', 104: 'the zebra again' }; await fresh(n, 3, true); OUT.length = 0;
    S.deleted.forEach(function (d) { var f = d.note.ATTACH_FILE_ID; S.bytes[f] = fileBytes(900, +f); d.note.ATTACH_SHA256 = null; }); var rl = rng(seed + 5000); S.lat = function () { return 3 + Math.floor(rl() * 60); };
    var store = function (q) {   // what the fake server's own route leaves out: details stored, versions, refusals now and then
        if (S.bad && q.action !== 'list' && q.action !== 'files_zip') { var b = S.bad; S.bad = null; if (b.net) S.unsure = Date.now() + 2200; return b; }   // (no answer at all: the list is read again two seconds later, and what was pressed stays off till then)
        if (q.action === 'file_version') {
            var nv = S.notes.filter(function (x) { return +x.ID === +q.note_id; })[0]; if (!nv) return { status: 404, json: { status: 'error', code: 'gone', message: 'This note was deleted.' } };
            var was = nv.ATTACH_FILE_ID; nv.ATTACH_FILE_ID = String(++next + 1000); if (S.held[was]) { S.held[nv.ATTACH_FILE_ID] = S.held[was]; delete S.held[was]; } S.bytes[nv.ATTACH_FILE_ID] = fileBytes(700, next); nv.ATTACH_SIZE = '700'; nv.ATTACH_SHA256 = null; S.meta[nv.ATTACH_FILE_ID] = { v: 5, e: q.expires_on || undefined, d: q.doc_date || undefined };
            return { ok: { status: 'success', message: 'New version added.' } };
        }
        if (q.action !== 'file_details') return null;
        var nt = S.notes.filter(function (x) { return +x.ID === +q.note_id; })[0];
        if (!nt) return { status: 404, json: { status: 'error', code: 'gone', message: 'This note was deleted.' } };
        var m = { v: ((S.meta[nt.ATTACH_FILE_ID] || {}).v || 0) + 1 }; if (q.doc_date) m.d = q.doc_date; if (q.expires_on) m.e = q.expires_on; S.meta[nt.ATTACH_FILE_ID] = m;
        return { ok: { status: 'success', message: 'Details saved.', file_id: +nt.ATTACH_FILE_ID, meta: m } };
    };
    S.fail = store;
    var act = {
        menu: function () { var $b = some($rows().find('.jf-more-btn')); press($b[0]); return 'menu of ' + idOf($b); },
        item: function () {
            var $m = $('#journalFilesBody .jf-menu:visible'); if (!$m.length) { act.menu(); $m = $('#journalFilesBody .jf-menu:visible'); }
            var $i = some($m.find('.jf-mi:visible')), id = idOf($i), t = $i.text(), k = $i.attr('class'); if (!$i.length) return 'no item';
            if (/jf-det-btn/.test(k) && item(id).find('.jf-docform').length === 0) delete M.det[id];
            press($i[0]); return t + ' of ' + (id || 'a deleted one');
        },
        escape: function () { if (M.typed && $('#journalFilesBody .jf-menu:visible').length === 0 && document.activeElement && document.activeElement.id === 'jfFilter') M.typed = false; key('Escape'); wordsAt = Date.now(); drop(); return 'Escape'; },
        away: function () { $('.jf-toolbar')[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); return 'a press beside'; },
        arrow: function () { var k = pick(['ArrowDown', 'ArrowUp', 'Home', 'End']); if ($(document.activeElement).is('.jf-more-btn, .jf-mi, .jf-view')) key(k); return k; },
        filter: function () { var v = pick(['Doc', 'Doc 3', 'zebra', 'nothing like it', 'n1', 'n2 doc', '"Doc 4"', '']); $('#jfFilter')[0].focus(); typeIn('#jfFilter', v); return 'typed ' + v; },
        clear: function () { var b = $('#jfFilterClear:visible')[0]; if (b) { press(b); wordsAt = Date.now(); } return 'filter emptied'; },
        sort: function () { var o = some($('#jfSort option')).val(); $('#jfSort')[0].focus(); $('#jfSort').val(o).trigger('change'); return 'sort ' + o; },
        show: function () { var $s = $('#jfShow:visible'); if (!$s.length) return 'no Show'; var o = some($s.find('option')).val(); $s[0].focus(); $s.val(o).trigger('change'); return 'show ' + o; },
        tick: function () { var c = some($rows().find('.jf-pick:enabled'))[0]; if (c) { c.focus(); c.checked = !c.checked; $(c).trigger('change'); } return 'tick ' + (c ? idOf(c) : ''); },
        all: function () { var c = $('#jfPickAll:visible')[0]; if (c && !c.disabled) { c.focus(); c.checked = !c.checked; $(c).trigger('change'); } return 'tick all'; },
        unpick: function () { press($('.jf-sel-clear:visible')[0]); return 'Clear'; },
        more: function () { var b = $('.jf-show-more:visible')[0]; if (b) press(b); return b ? 'Show more' : 'no more to show'; },
        view: function () { var b = some($('.jf-view:visible'))[0]; if (!b) return 'no views'; press(b); return 'view ' + b.id; },
        date: function () { var $f = some($('#jfLiveList .jf-docform:visible')), id = idOf($f), d = day(Math.floor(r() * 300)); if (!$f.length) return 'no form'; var el = $f.find('.journal-doc-date')[0]; if (el.disabled) return 'being saved'; el.focus(); el.value = d; el.dispatchEvent(new Event('input', { bubbles: true })); $(el).trigger('change'); M.det[id] = d; return 'dated ' + id + ' ' + d; },
        save: function () { var b = some($('#jfLiveList .jf-det-save:visible'))[0]; if (!b) return 'no form'; delete M.det[idOf(b)]; press(b); return 'details saved'; },
        cancel: function () { var b = some($('#journalFilesBody').find('.jf-det-cancel, .jf-nv-cancel, .jf-file-hold-cancel').filter(':visible'))[0]; if (!b) return 'no form'; var id = idOf(b); if ($(b).is('.jf-det-cancel')) delete M.det[id]; if ($(b).is('.jf-file-hold-cancel')) delete M.hold[id]; press(b); return 'form of ' + id + ' cancelled'; },
        send: function () {
            var b = some($('#jfLiveList .jf-nvform:visible')); if (!b.length) return 'no version form'; var id = idOf(b), f = b.find('.jf-nv-file')[0]; if (!f || f.disabled) return 'on its way';
            var dt = new DataTransfer(); dt.items.add(new File(['new words'], 'Doc ' + id + ' new.pdf', { type: 'application/pdf' })); f.files = dt.files; $(f).trigger('change');
            var go = item(id).find('.jf-nv-go')[0]; press(go); return 'version sent for ' + id + (go && !go.disabled ? '?' : '');
        },
        why: function () { var $f = some($('#jfLiveList .jf-file-reason:visible')), id = idOf($f); if (!$f.length) return 'no hold form'; $f[0].focus(); $f[0].value = 'Because ' + id; $f[0].dispatchEvent(new Event('input', { bubbles: true })); M.hold[id] = 'Because ' + id; return 'reason for ' + id; },
        hold: function () { var b = some($('#jfLiveList .jf-file-hold-go:visible'))[0]; if (!b) return 'no hold form'; press(b); M.hold = {}; return 'held ' + idOf(b); },
        zip: function () { var b = $('#jfZipBtn:visible')[0]; if (!b || b.disabled) return 'no zip'; S.zipLat = r() < 0.5 ? 5 : 80; press(b); return 'zip'; },
        stop: function () { var b = $('#jfZipLine').find('.jf-zip-cancel, .jf-zip-drop').filter(':visible')[0]; if (!b) return 'no zip line'; press(b); return 'zip: ' + $(b).text(); },
        note: function () { var b = some($rows().find('.jf-actions > .jf-show-note:visible'))[0]; if (!b) return 'no Show note'; var id = idOf(b); press(b); return 'to the note of ' + id; },
        restore: function () { var b = some($('#jfDelWrap .jf-restore:visible'))[0]; if (b) press(b); return 'restore'; },
        whole: function () { var b = $('#jfHoldWrap .jf-report-hold:visible, #jfHoldWrap .jf-report-release:visible, #jfHoldWrap .jf-hold-go:visible')[0], t = $('#jfHoldReason:visible')[0]; if (t && r() < 0.7) { t.focus(); t.value = 'Audit'; $(t).trigger('input'); } if (b) press(b); return 'the report: ' + $(b).text(); },
        types: function () { var b = $('#jfSetWrap').find('.jf-set-open, .jf-set-cancel, .jf-set-again').filter(':visible')[0]; if (b) press(b); return 'types: ' + $(b).text(); },
        notes: function () { press($('#journalTabBtnNotes')[0]); return 'Notes tab'; },
        back: function () { press($('#journalTabBtnFiles')[0]); return 'Files tab'; },
        reread: function () { window.PenumbraJournal.reload(); return 'read again'; },
        gone: function () { if (S.notes.length < 4) return 'enough gone'; var x = pick(S.notes); S.notes = S.notes.filter(function (y) { return y !== x; }); if (r() < 0.5) S.deleted.push(del(x)); window.PenumbraJournal.reload(); return 'someone deleted ' + x.ID; },
        added: function () { next++; S.bytes[next + 100] = fileBytes(500, next); S.notes.push(mkNote({ ID: next, ATTACH_NAME: 'New ' + next + '.docx', ATTACH_SIZE: '500', ATTACH_FILE_ID: String(next + 100), NOTE_TEXT: 'n' + next, CREATED_AT: day(0) + ' 01:0' + (next % 10) + ':00', CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park' })); window.PenumbraJournal.reload(); return 'someone added ' + next; },
        dated: function () { var x = pick(S.notes); S.meta[x.ATTACH_FILE_ID] = { v: 9, e: day(pick([-3, 5, 90])), t: pick([undefined, 'Certificate']) }; window.PenumbraJournal.reload(); return 'someone dated ' + x.ID; },
        kept: function () { var x = pick(S.notes); if (S.held[x.ATTACH_FILE_ID]) delete S.held[x.ATTACH_FILE_ID]; else S.held[x.ATTACH_FILE_ID] = { at: '2026-12-23 09:00:00', by: 'kim', reason: 'Audit' }; window.PenumbraJournal.reload(); return 'someone else\'s hold on ' + x.ID; },
        bad: function () { S.bad = pick([{ status: 500, json: { status: 'error', message: 'Not now.' } }, { net: true }, { status: 404, json: { status: 'error', code: 'gone', message: 'Gone.' } }, { status: 409, json: { status: 'error', code: 'changed', message: 'Changed.' } }]); return 'the next answer: ' + (S.bad.status || 'none'); }
    };
    // a form whose file is gone, or is on hold by now: what was typed for it goes too
    function drop() { Object.keys(M.det).forEach(function (id) { if (!S.notes.some(function (x) { return x.ID === id; })) delete M.det[id]; }); Object.keys(M.hold).forEach(function (id) { var x = S.notes.filter(function (y) { return y.ID === id; })[0]; if (!x || S.held[x.ATTACH_FILE_ID]) delete M.hold[id]; }); }
    var weights = { menu: 6, item: 14, escape: 5, away: 2, arrow: 4, filter: 6, clear: 2, sort: 3, show: 3, tick: 6, all: 2, unpick: 1, more: 1, view: 5, date: 6, save: 4, send: 4, cancel: 3, why: 3, hold: 2, zip: 3, stop: 2, note: 1, restore: 2, whole: 2, types: 2, notes: 1, back: 2, reread: 3, gone: 3, added: 3, dated: 3, kept: 2, bad: 2 }, bag = [];
    Object.keys(weights).forEach(function (k) { for (var i = 0; i < weights[k]; i++) bag.push(k); });
    var wrong = function (what, detail) { red++; ok('FW-' + what, false, 'seed ' + seed + ' (' + who + ') step ' + said.length + ': ' + detail + ' | ' + said.slice(-7).join(' > ') + ' | asked: ' + T.ajax.slice(-5).map(function (q) { return q.action; }).join() + ' pend ' + pend + (window.WL ? ' | ' + $('#jfLiveList .jf-nvform:visible, #jfLiveList .jf-docform:visible').text() : '')); };
    $('#jfFilter')[0].focus();
    for (var s = 0; s < steps && !red; s++) {
        var k = pick(bag); if ($('#journalFilesBody:visible').length === 0 && k !== 'back' && r() < 0.8) k = 'back';
        var inside = $(document.activeElement).closest('#journalFilesBody').length > 0, t;
        try { t = act[k](); } catch (e) { wrong('step-runs', k + ': ' + e.message + ' ' + String(e.stack).split('\n')[1]); break; }
        said.push(t); drop(); if (k === 'away') inside = false;   // (a press on what cannot have the focus takes it away, as everywhere)
        if (window.WL) WL.push(s + ' ' + t + ' @ ' + at() + ' pend ' + pend);
        var men = $('#journalLightbox .jf-menu:visible').length, exp = $('#journalLightbox .jf-more-btn[aria-expanded="true"]').length;
        if (men > 1 || men !== exp) wrong('one-menu', men + ' shown, ' + exp + ' said to be');
        if (OUT.length) { wrong('no-error', OUT.join(' / ')); break; }
        if (r() < 0.25) { await wait(Math.floor(r() * 25)); continue; }   // ...and on with the next while this one is on its way
        await wait(Math.max(40, wordsAt + 460 - Date.now(), (S.unsure || 0) - Date.now())); await settle(); if ((S.unsure || 0) > Date.now()) { await wait(S.unsure - Date.now()); await settle(); } drop();   // (the words are looked for inside the files 400 ms after the last key)
        if (OUT.length) { wrong('no-error', OUT.join(' / ')); break; }
        if (window.WL) WL.push('    settled @ ' + at() + ' line: ' + $('#journalStatusLine').text().slice(0, 90) + ' | forms ' + $('#jfLiveList .jf-docform:visible, #jfLiveList .jf-nvform:visible').map(function () { return idOf(this) + this.className.slice(0, 6); }).get().join());
        men = $('#journalLightbox .jf-menu:visible').length; exp = $('#journalLightbox .jf-more-btn[aria-expanded="true"]').length;
        if (men > 1 || men !== exp) wrong('one-menu', men + ' shown, ' + exp + ' said to be');
        if (inside && $('#journalFilesBody').is(':visible') && at() === 'nowhere') wrong('focus-somewhere', 'nowhere');
        if (inside && $(document.activeElement).is('.jf-item:has(.jf-more-btn:visible)')) wrong('focus-on-a-control', at());
        var ids = $('#journalLightbox [id]').map(function () { return this.id; }).get(), twice = ids.filter(function (x, i) { return ids.indexOf(x) !== i; }); if (twice.length) wrong('ids-once', twice.slice(0, 4).join());
        if (!$('#journalFilesBody').is(':visible')) continue;
        var $on = $('.jf-view[aria-selected="true"]'), $pane = $('#journalFilesBody > [role="tabpanel"]:visible'); if ($on.length !== 1 || $pane.length !== 1 || $on.attr('aria-controls') !== $pane[0].id || !$on.is(':visible')) wrong('one-view', $on.length + ' ' + $pane.length + ' ' + $on.attr('id'));
        var txt = $('#journalFilesBody').text() + ' ' + $('#journalStatusLine').text(), odd = txt.match(/undefined|NaN|\[object|null|Invalid/); if (odd) wrong('words', odd[0] + ' in ' + txt.substr(Math.max(0, odd.index - 40), 90));
        if (/Loading|Searching\u2026|Looking for/.test(txt)) wrong('nothing-loading', txt.match(/.{0,30}(Loading|Searching|Looking for).{0,40}/)[0]);
        var body = $('#journalFilesBody')[0]; if (body.scrollWidth > body.clientWidth + 1) wrong('no-sideways', body.scrollWidth + ' in ' + body.clientWidth);
        var off = $('#journalFilesBody').find('.jf-restore, .jf-mi, .jf-det-save, .jf-det-cancel, .jf-nv-cancel, .jf-file-hold-go, .jf-report-hold, .jf-report-release, .jf-pick, .jf-set-open').filter(':disabled'); if (off.length) wrong('none-left-off', off.length + ' ' + off[0].className);
        if (!$('#jfPaneLive, #jfLiveList').first().is(':visible')) continue;
        // the numbers (of a list longer than a page: the rest is behind Show more)
        if ($('.jf-show-more:visible').length) { if ($rows().length % 100) wrong('whole-pages', $rows().length); continue; }
        var have = S.notes.length, shown = $rows().length, q = $('#jfFilter').val().trim(), f = $('#jfFound').text(), narrowed = q || $('#jfShow:visible').val();
        if (!narrowed && (shown !== have || f)) wrong('every-file', shown + ' of ' + have + ' ' + f);
        if (narrowed && f !== shown + ' of ' + have) wrong('how-many', f + ' for ' + shown + ' of ' + have);
        if ($('#jfView-live .jf-view-n').text() !== String(have)) wrong('tab-number', $('#jfView-live .jf-view-n').text() + ' for ' + have);
        var ticked = $rows().find('.jf-pick:checked').length, marked = $rows().filter('.is-picked').length, z = btn('#jfZipBtn'); if (ticked !== marked) wrong('ticks-marked', ticked + ' ' + marked);
        var sel = (z.match(/^Download (\d+) selected$/) || [])[1]; if (ticked && !(+sel >= ticked)) wrong('zip-button', z + ' for ' + ticked + ' ticked');
        if (!sel && z !== (narrowed && shown > 1 && shown < have ? 'Download these ' + shown : shown === have && have > 1 ? z.replace(/^Download these \d+$/, 'Download all') && 'Download all' : 'Download' + (shown ? '' : ' (off)')) && !(narrowed && shown === have)) wrong('zip-words', z + ' for ' + shown + ' of ' + have);
        // what was typed
        Object.keys(M.det).forEach(function (id) { var $d = item(id).find('.jf-docform .journal-doc-date'); if (item(id).length && $d.day() !== M.det[id]) wrong('typed-stays', id + ': ' + $d.length + ' "' + $d.day() + '" not ' + M.det[id]); });
        Object.keys(M.hold).forEach(function (id) { var $d = item(id).find('.jf-file-reason'); if (item(id).length && $d.val() !== M.hold[id]) wrong('reason-stays', id + ': ' + $d.length + ' "' + $d.val() + '"'); });
    }
    return said.length;
}
(async function () {
    var total = 0, from = 1, seeds = 8, steps = 80;
    for (var i = 0; i < seeds; i++) { try { total += await walk(from + i, steps, 6 + (i % 3) * 5); } catch (e) { ok('FW-run', false, 'seed ' + (from + i) + ' ' + (e && (e.stack || e.message))); } S.bad = null; }
    ok('FW-steps', total === seeds * steps || NF > 0, total);
    if (!NF) ok('FW-always', true, seeds + ' readers, ' + total + ' steps');
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
