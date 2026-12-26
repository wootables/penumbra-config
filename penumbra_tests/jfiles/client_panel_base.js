// The page around the whole module: stubs of main.js's helpers and a fake manage_journal.php (S: the server's state; S.fail(q) answers
// in its place, S.lat: ms or a function of the request), T: what was sent, said and saved. For client_panel_tests.js.
var OUT = [];
function log() { OUT.push(Array.prototype.map.call(arguments, function (x) { return typeof x === 'string' ? x : JSON.stringify(x); }).join(' ')); document.getElementById('out').textContent = OUT.join('\n'); }
window.onerror = function (m, f, l, c, e) { log('JS ERROR ' + m + ' @' + l + ' ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : '')); };
window.addEventListener('unhandledrejection', function (e) { log('UNHANDLED ' + (e.reason && e.reason.message)); });
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
window.escHtml = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'); };
var T = { ajax: [], fetches: [], saves: [], toasts: [], expired: 0, imports: [], confirms: [], confirmAnswer: true };
var penumbra_vars = { currentUserKey: 'me', isGlobalAdmin: false, canEditReport: false, isAdmin: false, journalAccess: true, journal: {} };
window.confirm = function (q) { T.confirms.push(q); return T.confirmAnswer; };
window.show_text = function (h) { T.toasts.push($('<div>').html(h).text()); };
var handleSessionExpiredError = function () { T.expired++; };
var LOCK = '<svg class="journal-lock-ico" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/></svg>';
window.Penumbra = {
    escapeHtml: window.escHtml, journalReportId: 'rpt1', handleSessionExpiredError: handleSessionExpiredError,
    journalMentionPillHtml: function (u) { return '<span class="journal-mention-pill" data-uid="' + u + '">@' + u + '</span>'; },
    linkifyNoteHtml: function (h) { return h; }, refreshJournalBadge: function () { }, journalRowNotesChanged: function () { T.rowChanged = (T.rowChanged || 0) + 1; },
    journalAdminPeek: function () { return false; }, journalFilesKept: function () { return 30; },
    journalDeleteQuestion: function () { return 'Delete?'; },
    journalPrivate: { lock: LOCK, unlock: LOCK, ready: function () { return true; }, setReady: function () { }, isPrivate: function (n) { return +n.IS_PRIVATE === 1; },
        rootId: function (n) { return n.PARENT_ID ? String(n.PARENT_ID) : String(n.ID); }, audience: function () { return []; }, words: function () { return []; }, join: function (a) { return a.join(', '); },
        question: function () { return 'Private?'; }, pref: function () { return false; }, setPref: function () { } },
    mentionField: function (el) { return { getText: function () { return el.textContent || ''; }, setText: function (t) { el.textContent = t; }, clear: function () { el.textContent = ''; }, focus: function () { el.focus(); }, isEmpty: function () { return !el.textContent; } }; }
};
window.PenumbraPeople = { search: function (t, d) { d([]); }, rowHtml: function () { return ''; }, rowLabel: function () { return ''; }, pillHtml: function () { return ''; } };

// ---- the fake server
var S = { me: 'me', admin: false, editor: false, notes: [], deleted: [], held: {}, hold: null, text: {}, words: {}, meta: {}, types: [], textOn: true, bytes: {}, seq: 1000, lat: 5, fail: null, zip: null };
function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
function mkNote(o) {
    var id = o.ID || (++S.seq);
    return $.extend({ ID: String(id), SCOPE: 'report', ROW_KEY: null, NOTE_TEXT: '', ROW_SNAPSHOT: null, MENTIONS: null, RESOLVED: '0', CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself',
        ATTACH_NAME: null, ATTACH_MIME: null, ATTACH_SIZE: null, ATTACH_SHA256: null, ATTACH_FILE_ID: null, PARENT_ID: null, CREATED_AT: '2026-12-20 10:00:00', IS_PRIVATE: '0' }, o, { ID: String(id) });
}
function fileBytes(size, seed) { var b = new Uint8Array(size); for (var i = 0; i < size; i++) b[i] = (i * 7 + seed * 13) & 255; return b; }
// a note with a real file: bytes, its SHA-256
function mkFile(name, size, o, real) {
    o = o || {};
    var fid = o.fid || (++S.seq + 50000); delete o.fid;
    var n = mkNote($.extend({ ATTACH_NAME: name, ATTACH_SIZE: String(size), ATTACH_MIME: 'application/pdf', ATTACH_FILE_ID: String(fid), ATTACH_SHA256: 'ab'.repeat(32) }, o));
    if (real === false) return Promise.resolve(n);
    var b = fileBytes(size, fid); S.bytes[fid] = b;
    return crypto.subtle.digest('SHA-256', b).then(function (d) { n.ATTACH_SHA256 = hex(d); return n; });
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function filesInfo() {
    var f = { kept_days: 30, deleted: S.deleted.length, zip: S.zip || { max_files: 500, max_bytes: 104857600 }, history: S.admin || S.editor, types: clone(S.types),
        settings: { can_edit: S.admin || S.editor, versions_max: 50, warn_days: 30, notify: [] }, meta: clone(S.meta) };
    if (S.textOn) f.text = { on: true, st: clone(S.text) };
    if (S.admin) { f.hold = { report: S.hold, files: S.notes.filter(function (n) { return n.ATTACH_NAME; }).length + S.deleted.length, held: Object.keys(S.held).length, deleted: S.deleted.length }; f.held = clone(S.held); }
    return f;
}
// {ok: json} | {status: n, json|text} | {net: true} | {stop: true} (stopped on purpose)
function route(q) {
    if (S.fail) { var r = S.fail(q); if (r) return r; }
    var i;
    switch (q.action) {
        case 'list': return { ok: { status: 'success', installed: true, private_ready: true, files: filesInfo(), as_of: null, data: clone(S.notes), report: { id: 1, short_id: q.report_id, title: 'Report ' + q.report_id } } };
        case 'mark_seen': return { ok: { status: 'success' } };
        case 'files_deleted': return { ok: { status: 'success', ready: true, kept_days: 30, can_hold: S.admin, hold: S.admin ? filesInfo().hold : undefined,
            data: S.deleted.slice(0, +q.most || 300).map(function (d) { return clone(d.row); }), more: S.deleted.length >= (+q.most || 300) ? S.deleted.length - (+q.most || 300) : undefined } };
        case 'file_restore':
            for (i = 0; i < S.deleted.length; i++) if (+S.deleted[i].row.file_id === +q.file_id) { S.notes.push(S.deleted[i].note); S.deleted.splice(i, 1); return { ok: { status: 'success', message: 'Restored.' } }; }
            return { status: 404, json: { status: 'error', code: 'gone', message: 'This file is not in Deleted files any more: it was restored, or removed.' } };
        case 'file_hold':
            if (q.all) S.hold = q.hold ? { at: '2026-12-23 09:00:00', by: 'me', reason: q.reason } : null;
            else if (q.hold) S.held[q.file_id] = { at: '2026-12-23 09:00:00', by: 'me', reason: q.reason }; else delete S.held[q.file_id];
            return { ok: { status: 'success', message: q.hold ? 'Put on hold.' : 'Released.' } };
        case 'file_history': return { ok: { status: 'success', file: { sha256: 'ab'.repeat(32), added_at: '2026-12-20 10:00:00' }, events: [{ kind: 'added', by: 'me', at: '2026-12-20 10:00:00' }], partial: false, max: 300 } };
        case 'files_search': {
            var terms = String(q.q).toLowerCase().split(/\s+/), hits = {};
            S.notes.forEach(function (n) { var w = S.words[n.ATTACH_FILE_ID]; if (!w || S.text[n.ATTACH_FILE_ID]) return; var t = []; terms.forEach(function (x, k) { if (w.toLowerCase().indexOf(x) >= 0) t.push(k); }); if (t.length) hits[n.ATTACH_FILE_ID] = { t: t, s: [[w, 0]] }; });
            return { ok: { status: 'success', terms: terms, hits: hits, more: false, st: clone(S.text) } };
        }
        case 'files_text_read': { var st = {}; (q.file_ids || []).forEach(function (f) { if (S.text[f] === 'u') { delete S.text[f]; st[f] = ''; } }); return { ok: { status: 'success', read: Object.keys(st).length, st: st, left: [] } }; }
        case 'delete': S.notes = S.notes.filter(function (n) { return +n.ID !== +q.note_id && +n.PARENT_ID !== +q.note_id; }); return { ok: { status: 'success', message: 'Note deleted.' } };
        default: return { ok: { status: 'success' } };
    }
}
function parseReq(o) {
    var q = {};
    String(o.url || '').replace(/^[^?]*\??/, '').split('&').forEach(function (p) { if (!p) return; var k = p.split('='); q[k[0]] = decodeURIComponent(k[1] || ''); });
    if (typeof o.data === 'string') { try { $.extend(q, JSON.parse(o.data)); } catch (e) { } }
    else if (window.FormData && o.data instanceof FormData) o.data.forEach(function (v, k) { q[k] = v; });
    return q;
}
$.ajax = function (o) {
    var q = parseReq(o), d = $.Deferred(), lat = typeof S.lat === 'function' ? S.lat(q) : S.lat;
    T.ajax.push(q);
    var res = null, early = q.action === 'list' || q.action === 'files_deleted' || q.action === 'files_search';
    if (early) res = route(q);   // a read answers what was there as it was asked
    var fire = function () {
        var r = res || route(q), xhr;
        if (r.net || r.stop) { xhr = { status: 0, statusText: r.stop ? 'abort' : 'error', responseText: undefined, getResponseHeader: function () { return null; } }; d.reject(xhr, xhr.statusText, ''); $(document).trigger('ajaxError', [xhr, { url: o.url }]); }
        else if (r.status) { xhr = { status: r.status, statusText: 'error', responseJSON: r.json, responseText: r.text !== undefined ? r.text : JSON.stringify(r.json || {}), getResponseHeader: function (h) { return (r.hdr && r.hdr[h]) || null; } }; d.reject(xhr, 'error', ''); $(document).trigger('ajaxError', [xhr, { url: o.url }]); }
        else d.resolve(r.ok);
    };
    var go = function () { try { fire(); } finally { WAY--; } };
    WAY++;
    if (lat < 0) go(); else setTimeout(go, lat);
    var p = d.promise(); p.abort = function () { };
    return p;
};
function acts(a) { return T.ajax.filter(function (q) { return q.action === a; }); }
var enc = new TextEncoder();
function mkzip(entries) {
    var parts = [], cd = [], off = 0;
    entries.forEach(function (e) {
        var nm = enc.encode(e.name), lh = new Uint8Array(30 + nm.length), dv = new DataView(lh.buffer);
        dv.setUint32(0, 0x04034b50, true); dv.setUint32(18, e.data.length, true); dv.setUint32(22, e.data.length, true); dv.setUint16(26, nm.length, true); lh.set(nm, 30);
        var ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint32(20, e.data.length, true); cv.setUint32(24, e.data.length, true); cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true); ch.set(nm, 46);
        parts.push(lh, e.data); cd.push(ch); off += lh.length + e.data.length;
    });
    var cds = cd.reduce(function (s, c) { return s + c.length; }, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cds, true); ev.setUint32(16, off, true);
    var all = parts.concat(cd, [end]), n = all.reduce(function (s, c) { return s + c.length; }, 0), out = new Uint8Array(n), o = 0;
    all.forEach(function (c) { out.set(c, o); o += c.length; });
    return out;
}
window.fetch = function (url, opts) {
    var body = {}; try { body = JSON.parse(opts.body); } catch (e) { }
    T.fetches.push(body.action ? body : { url: url });
    if (S.fetch) { var f = S.fetch(url, body, opts); if (f) return f; }
    if (body.action === 'files_zip') {
        var byId = {}; S.notes.forEach(function (n) { byId[n.ID] = n; });
        var gone = body.note_ids.filter(function (id) { return !byId[id]; }).length;
        if (gone) return Promise.resolve(new Response(JSON.stringify({ status: 'error', code: 'changed', gone: gone, message: 'One of the files is no longer on a note you can see: deleted or made private since the list was shown. Nothing was downloaded. The list shows the files as they are now: download again.' }), { status: 409, headers: { 'Content-Type': 'application/json' } }));
        var ents = [{ name: '_index.csv', data: enc.encode('File,Note\r\n') }];
        body.note_ids.forEach(function (id) { ents.push({ name: byId[id].ATTACH_NAME, data: S.bytes[byId[id].ATTACH_FILE_ID] }); });   // what the note has NOW, as the server does
        var z = mkzip(ents), nm = body.report_id + ' journal files 2026-12-23' + (body.part ? ' (part ' + body.part.replace('/', ' of ') + ')' : '') + '.zip';
        return new Promise(function (res, rej) {
            var t = setTimeout(function () { res(new Response(z, { status: 200, headers: { 'Content-Type': 'application/zip', 'X-Penumbra-Zip-Bytes': String(z.length), 'Content-Disposition': 'attachment; filename="x.zip"; filename*=UTF-8\'\'' + encodeURIComponent(nm) } })); }, S.zipLat || 5);
            if (opts.signal) opts.signal.addEventListener('abort', function () { clearTimeout(t); rej(new DOMException('aborted', 'AbortError')); });
        });
    }
    return Promise.reject(new TypeError('Failed to fetch'));
};
var _cou = URL.createObjectURL.bind(URL), _lastBlob = null;
URL.createObjectURL = function (b) { _lastBlob = b; return _cou(b); };
HTMLAnchorElement.prototype.click = function () { if (this.download) T.saves.push({ name: this.download, size: _lastBlob ? _lastBlob.size : -1 }); };
// ---- driving it
function openPanel() { window.PenumbraJournal.open(); return wait(700); }
function files() { $('#journalTabBtnFiles').trigger('click'); return wait(60); }
function closePanel() { $('#journalLightbox .close-lightbox').trigger('click'); return wait(700); }
function names() { return $('#jfLiveList .jf-file .journal-attach-name').map(function () { return $(this).text(); }).get(); }
function item(id) { return $('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }
function typeIn(sel, v) { var el = $(sel)[0]; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
function vis(sel) { var e = $(sel); return e.length && e.is(':visible') ? e.text().replace(/\s+/g, ' ').trim() : null; }
function line() { return vis('#journalStatusLine'); }
function focusOn() { var a = document.activeElement; return a ? a.tagName + (a.id ? '#' + a.id : '') + (a.className && typeof a.className === 'string' ? '.' + a.className.split(' ').join('.') : '') : 'none'; }
// main.js's own close handler
$(document).on('click', '.help-lightbox', function (e) { if ($(e.target).hasClass('close-lightbox')) { $(this).fadeOut(); } });
jQuery.fx.off = true;   // no frames tick under virtual time: a fadeOut never ends
// ---- the checks of client_panel_tests.js and client_rows_tests.js: what they share
var RES = [], NP = 0, NF = 0;
function ok(id, cond, detail) { if (cond) NP++; else NF++; RES.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).replace(/\s+/g, ' ').slice(0, 300) : '')); }
var WAY = 0;   // requests on their way
function idle() { return until(function () { return !WAY; }).then(function () { return wait(30); }).then(function () { return WAY ? idle() : 0; }); }   // every answer is there, and drawn
function until(fn, ms) { var t = 0; return new Promise(function (res) { (function go() { if (fn()) res(true); else if ((t += 10) > (ms || 5000)) res(false); else setTimeout(go, 10); })(); }); }
function sent(a) { return acts(a).length; }
function del(note) { return { note: note, row: { file_id: +note.ATTACH_FILE_ID, name: note.ATTACH_NAME, size: +note.ATTACH_SIZE, sha256: note.ATTACH_SHA256, can_download: true, can_restore: true, deleted_by: 'me', deleted_at: '2026-12-22 08:00:00', kept_until: '2027-01-21', uploaded_by: 'me' } }; }
function user(who) { S.admin = who === 'admin'; S.editor = who !== 'reader'; penumbra_vars.isGlobalAdmin = S.admin; penumbra_vars.canEditReport = S.editor; }
// a new start: n files (ids 1.., file ids 101..), k deleted ones (file ids 9..), the panel closed and opened again on the Files tab
async function fresh(n, k, real) {
    S.fail = null; S.fetch = null; S.lat = 5; S.held = {}; S.hold = null; S.zip = null; S.zipLat = 0; S.types = []; S.notes = []; S.deleted = [];
    for (var i = 1; i <= n; i++) S.notes.push(await mkFile('Doc ' + i + '.pdf', 1000, { ID: i, fid: 100 + i, CREATED_AT: '2026-12-1' + (i % 10) + ' 10:00:00', NOTE_TEXT: 'n' + i }, !!real));
    for (i = 0; i < (k || 0); i++) S.deleted.push(del(await mkFile('Old ' + i + '.pdf', 900, { ID: 50 + i, fid: 9 + i, NOTE_TEXT: 'x' }, false)));
    await closePanel(); await openPanel(); await files(); await wait(60);
    $('#jfZipLine .jf-zip-drop').trigger('click'); $('#journalFilesBody .jf-sel-clear').trigger('click');   // the parts left of the zip before, and what was picked for it
    T.toasts = []; T.saves = []; T.fetches = []; T.confirms = [];
}
function press(el) { if (!el) return; el.focus(); HTMLElement.prototype.click.call(el); }
// (2026-12-24, frows) one of the tab's views; what a file's menu holds, picked in it (id: a note's, or 'f' and a file's)
function view(v) { press($('#jfView-' + v)[0]); }
function row(id) { return /^f/.test(id) ? $('#jfDelWrap .jf-item[data-file-id="' + String(id).slice(1) + '"]') : item(id); }
function menu(id, sel) { press(row(id).find('.jf-more-btn')[0]); press(row(id).find('.jf-menu:visible ' + sel)[0]); }
function zipBtn() { return btn('#jfZipBtn') + ' | ' + ($('#jfZipBtn').attr('title') || ''); }
function at() { var a = document.activeElement; if (!a || a === document.body) return 'nowhere'; var it = $(a).closest('.jf-item'); return (a.id || a.className.replace(/journal-\S+ ?/g, '')) + (it.length ? ' of ' + (it.attr('data-note-id') || 'f' + it.attr('data-file-id')) : ''); }
function noteIds() { return $('#journalNotesList .journal-note').map(function () { return $(this).attr('data-note-id'); }).get().sort().join(','); }
function btn(sel) { var $b = $(sel).first(); return $b.length ? $b.text() + ($b.prop('disabled') ? ' (off)' : '') : 'none'; }
