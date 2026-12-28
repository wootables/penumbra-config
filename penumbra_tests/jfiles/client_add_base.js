// (2026-12-26, addfiles) What client_add_tests.js and client_addsend_tests.js share: the fake server's answer to a note that is added (a request that can be
// stopped, and its bytes on their way), files made here, the form and its boxes. client_panel_base.js has the rest: S the server, T what was sent and said.
var SEP = '\u241F', COLS = ['PROTOCOL', 'PI', 'TITLE', 'STATUS'];
var ROWS = [['IACUC-21-123', 'Smith, Anna', 'Housing of mice', 'Approved'], ['IACUC-21-124', 'Lee, Kim', 'Rat study', 'Expired'], ['IRB-7', 'Park, Lee', 'Survey of parents', 'Approved']];
for (var _i = 0; _i < 12; _i++) ROWS.push(['PRJ-' + (500 + _i), 'Many, Person', 'Study ' + _i, 'Open']);
var TYPES = [{ name: 'Protocol', group: 'IACUC', months: 36 }, { name: 'Budget', group: '', months: null }];
var PEOPLE = [{ username: 'alee', name: 'Ann Lee' }, { username: 'bkim', name: 'Bo Kim' }, { username: 'zout', name: 'Zed Outside' }];
PenumbraPeople.search = function (t, d) { t = t.toLowerCase(); d(PEOPLE.filter(function (p) { return p.username.indexOf(t) >= 0 || p.name.toLowerCase().indexOf(t) >= 0; })); };
PenumbraPeople.rowHtml = function (p) { return p.name; }; PenumbraPeople.rowLabel = function (p) { return p.name; };
S.shared = false; S.addLat = 20; S.onAdd = null;
function utcNow() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()); }
function addNote(q) {
    var root = S.notes.filter(function (n) { return n.SCOPE === 'row' && n.ROW_KEY === q.row_key && !n.PARENT_ID; })[0], f = q.attachment, who = JSON.parse(q.mentions || '[]'), id = ++S.seq;
    if (q.parent_id && !S.notes.some(function (n) { return n.ID === String(q.parent_id); })) return { status: 404, json: { status: 'error', code: 'parent_gone', message: 'The note you are replying to was deleted.' } };
    if (S.shared && q.scope === 'row' && !q.parent_id && root) return { status: 409, json: { status: 'error', conflict: true, message: 'This row has its note already.', current: clone(root) } };
    S.notes.push(mkNote({ ID: id, SCOPE: q.scope || 'report', ROW_KEY: q.row_key || null, NOTE_TEXT: q.note_text, PARENT_ID: q.parent_id || null, ATTACH_NAME: q.file_name, ATTACH_SIZE: String(f ? f.size : 0), ATTACH_FILE_ID: String(id + 50000),
        ATTACH_MIME: 'application/pdf', ATTACH_SHA256: 'ab'.repeat(32), IS_PRIVATE: q['private'] ? '1' : '0', ROW_SNAPSHOT: q.row_snapshot || null, CREATED_AT: utcNow() }));
    return { ok: { status: 'success', message: 'Note added.', attachment: { note_id: id, name: q.file_name },
        mention_results: who.map(function (w) { var out = w.user === 'zout'; return { user: w.user, authorized: !out, emailed: !out && w.user !== 'me', skipped: out ? 'no_access' : null }; }), reply_results: [] } };
}
var _route0 = route;
route = function (q) {
    if (S.fail) { var r = S.fail(q); if (r) return r; }
    if (q.action === 'check_access') { var res = {}; String(q.users).split(',').forEach(function (u) { var p = PEOPLE.filter(function (x) { return x.username === u; })[0]; res[u] = { authorized: u !== 'zout', name: p ? p.name : '' }; }); return { ok: { status: 'success', results: res } }; }
    return q.action === 'add' ? addNote(q) : _route0(q);
};
// 'add' as the browser has it: Cancel stops it before the server has it; up(part): so much of it is there (1: all of it)
var UP = null, _ajax0 = $.ajax;
$.ajax = function (o) {
    var q = parseReq(o);
    if (q.action !== 'add') return _ajax0.call($, o);
    var d = $.Deferred(), p = d.promise(), off = false, x = o.xhr ? o.xhr() : null, size = q.attachment ? q.attachment.size : 0, t;
    q.at = T.ajax.push(q); WAY++; T.now = (T.now || 0) + 1; T.most = Math.max(T.most || 0, T.now);
    var end = function (f) { if (off) return; off = true; clearTimeout(t); WAY--; T.now--; f(); };
    UP = function (part) { if (x) { x.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: Math.round(size * part), total: size })); if (part === 1) x.upload.dispatchEvent(new ProgressEvent('load')); } };
    t = setTimeout(function () {
        end(function () {
            var r = route(q), xhr;
            if (r.ok) { d.resolve(r.ok, 'success', { status: 200 }); return; }
            xhr = r.net ? { status: 0, statusText: 'error', getResponseHeader: function () { return null; } }
                : { status: r.status, statusText: 'error', responseJSON: r.json, responseText: r.text !== undefined ? r.text : JSON.stringify(r.json || {}), getResponseHeader: function (h) { return (r.hdr && r.hdr[h]) || null; } };
            d.reject(xhr, 'error', '');
        });
    }, typeof S.addLat === 'function' ? S.addLat(q) : S.addLat);
    p.abort = function () { end(function () { d.reject({ status: 0, statusText: 'abort', getResponseHeader: function () { return null; } }, 'abort', 'abort'); }); };
    return p;
};
// journalSend looks at a file's first bytes. A real read ends in real time while the page's clock runs ahead (virtual time): on a busy PC it came after what a
// check had waited for. The files made here answer from memory, at once; any other counts as on its way (idle).
var _bytes = new WeakMap(), _slice0 = Blob.prototype.slice, _read0 = Blob.prototype.arrayBuffer;
Blob.prototype.slice = function (a, b) { var s = _slice0.apply(this, arguments), m = _bytes.get(this); if (m) _bytes.set(s, m.subarray(a, b)); return s; };
Blob.prototype.arrayBuffer = function () { var m = _bytes.get(this); if (m) return Promise.resolve(m.slice().buffer); WAY++; return _read0.call(this).finally(function () { WAY--; }); };
// a mouse, unless a check says a finger (headless Edge has neither)
var TOUCH = false, _mm = window.matchMedia.bind(window);
window.matchMedia = function (q) { return q === '(hover: none)' ? { matches: TOUCH } : _mm(q); };
// ---- files, and the form's boxes. k: which file of the form (0: the first)
var _lm = 0;
function F(name, size, o) { var u = new Uint8Array(size === undefined ? 1000 : size).fill(65), f = new File([u], name, { type: (o && o.type) || 'application/pdf', lastModified: (o && o.lm) || ++_lm }); _bytes.set(f, u); return f; }
function big(name, size) { var f = F(name, 10); Object.defineProperty(f, 'size', { value: size }); return f; }
function dt(fs) { var d = new DataTransfer(); fs.forEach(function (f) { d.items.add(f); }); return d; }
// a paste as a browser sends it; Firefox takes no clipboard for one made by a script, so there it is put on
function pasteEvent(d) { var e = new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }); if (!e.clipboardData || e.clipboardData.items.length !== d.items.length) Object.defineProperty(e, 'clipboardData', { value: d }); return e; }
function pick(fs) { var i = $('#jfAddFile')[0]; Object.defineProperty(i, 'files', { configurable: true, get: function () { return fs; } }); i.dispatchEvent(new Event('change', { bubbles: true })); delete i.files; return wait(40); }
function A(k) { return $('.jf-add .jf-a-file').eq(k || 0); }
function form() { return $('#journalFilesBody .jf-add').length ? $('.jf-add .jf-a-file .jf-name').map(function () { return $(this).text(); }).get().join(',') : 'none'; }
function say(sel) { var e = $(sel); return e.length && !e.prop('hidden') && e.is(':visible') ? e.text().replace(/\s+/g, ' ').trim() : ''; }
function err(k) { return say(A(k).find('.jf-a-err')); }
function errs() { return $('.jf-a-err:visible').map(function () { return $(this).text(); }).get().join(' | '); }
function go() { return $('.jf-a-go').text() + ($('.jf-a-go').attr('aria-disabled') === 'true' ? ' (off)' : ''); }
function rowOf(k) { var $r = A(k).find('.jf-a-rowf'); return $r.prop('hidden') ? 'no row' : $r.find('.jf-a-pill').length ? $r.find('.pnb-pill-name b').text() + ($r.find('.jf-a-from').length ? ' (name)' : '') : $r.find('.jf-a-why').length ? $r.find('.jf-a-why').text() : 'box:' + $r.find('.jf-a-row').val(); }
function box(k) { return A(k).find('.jf-a-row')[0]; }
function list(k) { var $l = A(k).find('.jf-a-rows'); return !$l.length || $l.prop('hidden') ? 'shut' : $l.find('.jf-a-hit').map(function () { return $(this).find('.jf-a-hit-k').text() + ($(this).hasClass('is-on') ? '*' : ''); }).get().join(',') + ($l.find('.jf-a-more').length ? ' [' + $l.find('.jf-a-more').text() + ']' : ''); }
function typeRow(k, v) { var x = box(k); x.focus(); x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); return wait(250); }
async function takeRow(k, v) { await typeRow(k, v); key('Enter', box(k)); await wait(20); }
async function typeRowOff(k) { click(A(k).find('.jf-a-unrow')); await wait(20); }   // off its row again
function key(k, el, o) { var e = new KeyboardEvent('keydown', $.extend({ key: k, code: k, bubbles: true, cancelable: true }, o)); return !(el || document.activeElement).dispatchEvent(e); }
function note(k, v) { var n = A(k).find('.jf-a-note')[0]; n.focus(); n.textContent = v; var r = document.createRange(); if (n.firstChild) r.setStart(n.firstChild, v.length); else r.selectNodeContents(n); r.collapse(true); var s = getSelection(); s.removeAllRanges(); s.addRange(r); n.dispatchEvent(new Event('input', { bubbles: true })); return wait(300); }
function noteOf(k) { return A(k).find('.jf-a-note').text(); }
function type(k, name) { var s = A(k).find('.journal-doc-type')[0], o = $(s).find('option').filter(function () { return $(this).attr('data-name') === name; })[0]; s.focus(); s.selectedIndex = o ? o.index : 0; s.dispatchEvent(new Event('change', { bubbles: true })); return wait(20); }
function typeOf(k) { var s = A(k).find('.journal-doc-type')[0]; return !s ? 'none' : s.selectedIndex > 0 ? $(s.options[s.selectedIndex]).attr('data-name') : '-'; }
function day(k, which, v) { var x = A(k).find(which === 'exp' ? '.journal-doc-exp' : '.journal-doc-date')[0]; x.focus(); x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); x.blur(); return wait(20); }
function dayOf(k, which) { return A(k).find(which === 'exp' ? '.journal-doc-exp' : '.journal-doc-date').day(); }
function click(sel) { var el = typeof sel === 'string' || (sel && sel.jquery) ? $(sel)[0] : sel; if (!el) { ok('no ' + sel, false); return; } el.focus(); HTMLElement.prototype.click.call(el); }
async function add() { click('.jf-a-go'); await wait(100); await done(); }
// what was being added is there, or said; the panel may be shut (its form stands nowhere then)
async function done() { await idle(); await until(function () { return !WAY && !/Adding/.test($('.jf-a-go').text() || ''); }, 30000); await idle(); }
function here() { var a = document.activeElement; if (!a || a === document.body) return 'nowhere'; var f = $(a).closest('.jf-a-file'); return (a.id && !/^jfARow/.test(a.id) ? a.id : (/(?:^| )(jf-a-[\w-]+|journal-doc-[\w-]+)/.exec(a.className) || [0, a.className || a.tagName])[1]) + (f.length ? '@' + f.index() : ''); }
function views() { return $('.jf-view:visible').map(function () { return $(this).text().replace(/\s+/g, ' ').trim() + ($(this).attr('aria-selected') === 'true' ? '*' : ''); }).get().join(' | '); }
function adds() { return acts('add'); }
// a new start, the form empty: n files on notes, k deleted
async function start(who, n, k, types) {
    if ($('.jf-add').length) { S.addLat = 1; await until(function () { return !/Adding/.test(go()); }, 20000); if ($('.jf-a-cancel').length) click('.jf-a-cancel'); }
    user(who || 'reader'); S.shared = false; S.addLat = 20; window.Penumbra.journalReportId = 'rpt1'; Penumbra.journalPrivate.setPref(false);
    setRows(COLS, ROWS);
    await fresh(n || 0, k || 0);
    if (types) { S.types = clone(types === true ? TYPES : types); await window.PenumbraJournal.reload(); await wait(80); }
    T.ajax = []; T.toasts = []; T.rowChanged = 0; T.most = 0; T.now = 0;
}
async function runAll(fs) {
    try { for (var i = 0; i < fs.length; i++) await fs[i](); }
    catch (e) { NF++; RES.push('FAIL the checks stopped: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 5).join(' | ')); }
    log(RES.join('\n')); log('TOTAL pass=' + NP + ' fail=' + NF);
}
