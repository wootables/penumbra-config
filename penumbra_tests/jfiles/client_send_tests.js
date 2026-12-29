// (2026-12-23, fsweep) client_big.py's second page: main.js from the file chips to the drop, lifted whole, with main.css. What
// journalSend refuses, says and leaves on the server, Cancel, leaving the page; the chip, its preview and its "Opening…"; a file
// picked, dropped and pasted; the sign-in dialog; the helpers other files call. $.ajax and fetch are played by the scripts below.
var HB = setInterval(function () { }, 4);   // as in client_big_tests.js: the virtual clock waits for a file read
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var PAD = new Blob([new Uint8Array(1048576)]);
function realTime() { return PAD.slice(1).arrayBuffer().then(function (ab) { return crypto.subtle.digest('SHA-256', ab); }); }
// true once fn is; false after 3000 looks, each a file read long (real time, whatever the virtual clock says)
async function until(fn) {
    for (var i = 0; i < 3000; i++) { if (fn()) return true; await wait(5); if (i % 10 === 9) await realTime(); }
    return !!fn();
}
var MB = 1048576, P = window.Penumbra, TOK = 'ab12ab12ab12ab12ab12ab12ab12ab12';
function mkfile(n, name, type) { return new File([new Uint8Array(n)], name, { type: type || '' }); }
var BIG = mkfile(26 * MB + 5, 'big.pdf', 'application/pdf');

// ---- $.ajax: every request is kept in REQ; what() says what comes back ({status, json, st}), or 'hold'
var REQ = [], WHAT = null, realAjax = $.ajax;
function actionOf(o) { if (o.data instanceof FormData) return String(o.data.get('action')); try { return String(JSON.parse(o.data).action); } catch (e) { return ''; } }
$.ajax = function (o) {
    var d = $.Deferred(), rq = { kind: actionOf(o), o: o, global: o.global !== false, aborted: false, t: Date.now() };
    var x = { status: 0, statusText: '', responseJSON: undefined, responseText: '', getResponseHeader: function () { return null; }, getAllResponseHeaders: function () { return ''; },
        abort: function () { if (d.state() !== 'pending') return; rq.aborted = true; x.statusText = 'abort'; d.reject(x, 'abort', 'abort'); } };
    d.promise(x);
    rq.x = x;
    rq.answer = function (a) {
        if (d.state() !== 'pending') return;
        x.status = a.status;
        if (a.json) { x.responseJSON = a.json; x.responseText = JSON.stringify(a.json); } else x.responseText = a.text || '';
        if (a.status === 200 && !a.st) d.resolve(a.json, 'success', x); else d.reject(x, a.st || 'error', '');
    };
    REQ.push(rq);
    if (typeof o.xhr === 'function') rq.viaXhr = o.xhr;
    var a = (WHAT && WHAT(rq)) || null;
    if (!a) {
        if (rq.kind === 'upload_start') a = { status: 200, json: { status: 'success', token: TOK, piece_bytes: 32 * MB, pieces: 1 } };
        else a = { status: 200, json: { status: 'success', note: { ID: 9 } } };
    }
    if (a !== 'hold') setTimeout(function () { rq.answer(a); }, 0);
    return x;
};
function kinds() { return REQ.map(function (r) { return r.kind; }).join(' '); }
function of(k) { return REQ.filter(function (r) { return r.kind === k; }); }
var HOST = document.getElementById('upHost');
function bar() { return HOST.querySelector('.pnb-upbar'); }
function go(file, o) {
    o = o || {};
    REQ = []; WHAT = o.what || null;
    var fd = new FormData();
    fd.append('action', 'add'); fd.append('report_id', 'rpt1');
    if (file instanceof Blob) fd.append('attachment', file, file.name);
    var opts = { url: 'manage_journal.php', method: 'POST', data: o.data || fd, dataType: 'json' };
    var r = { state: 'pending', texts: [], opts: opts, up: file ? P.fileUploadProgress(HOST, file, '', null) : null };
    var mo = new MutationObserver(function () { var t = HOST.querySelector('.pnb-upbar-text'); if (t && r.texts[r.texts.length - 1] !== t.textContent) r.texts.push(t.textContent); });
    mo.observe(HOST, { subtree: true, childList: true, characterData: true });
    r.p = P.journalSend(opts, file, r.up);
    r.atOnce = REQ.length;
    r.p.done(function () { r.state = 'done'; r.args = arguments; r.ctx = this; }).fail(function () { r.state = 'fail'; r.args = arguments; }).always(function () { mo.disconnect(); if (r.up) r.up.done(); });
    return r;
}
async function ended(r) { if (!(await until(function () { return r.state !== 'pending'; }))) { ok('E-hung', false, kinds()); try { r.p.abort(); } catch (e) { } } await wait(5); return r; }
function msg(r) { var x = r.args && r.args[0]; return x && x.responseJSON ? String(x.responseJSON.message || '') : ''; }
function code(r) { var x = r.args && r.args[0]; return x && x.responseJSON ? x.responseJSON.code : ''; }
// a File whose bytes the browser will not give any more (after: only from its n-th slice on)
function gone(size, after) {
    var f = mkfile(size, 'scan.pdf', 'application/pdf'), n = 0, slice = File.prototype.slice;
    f.slice = function (a, b) { return n++ < (after || 0) ? slice.call(f, a, b) : { size: b - a, arrayBuffer: function () { return Promise.reject(new DOMException('The requested file could not be read', 'NotReadableError')); } }; };
    return f;
}
function asked() {   // does leaving the page ask now?
    var e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
}
var GONE = 'The file was changed, moved or deleted on this computer since it was picked: pick it again.';

async function sending() {
    var r, u;
    // a file the browser cannot read any more: one sentence, nothing sent - small, large, and in the middle of the pieces
    r = await ended(go(gone(MB)));
    ok('FS-gone-small', r.state === 'fail' && REQ.length === 0 && msg(r) === GONE && code(r) === 'file' && r.args[0].status === 0 && r.args[1] === 'error' && !bar(), kinds() + ' ' + msg(r));
    r = await ended(go(gone(26 * MB)));
    ok('FS-gone-large', r.state === 'fail' && REQ.length === 0 && msg(r) === GONE && code(r) === 'file', kinds() + ' ' + msg(r));
    r = await ended(go(gone(26 * MB, 1)));
    ok('FS-gone-piece', r.state === 'fail' && kinds() === 'upload_start upload_cancel' && msg(r) === GONE && REQ[1].global === false, kinds() + ' ' + msg(r));
    // while its first byte is being read (a drive that has to wake): the bar with Cancel, which works, and nothing is sent after
    var rel = null, slow = mkfile(3 * MB, 'slow.pdf', 'application/pdf');
    slow.slice = function () { return { arrayBuffer: function () { return new Promise(function (res) { rel = res; }); } }; };
    r = go(slow);
    await until(function () { return !!bar(); });
    var b = bar() && bar().querySelector('.pnb-upbar-cancel'), hidden = b ? b.hidden : null;
    if (b) b.click();
    await ended(r);
    if (rel) rel(new ArrayBuffer(1));
    await wait(50);
    ok('FS-read-cancel', !!b && hidden === false && r.state === 'fail' && r.args[1] === 'abort' && r.up.cancelled() === true && REQ.length === 0, (b ? 'bar' : 'no bar') + ' ' + r.state + ' ' + kinds());
    // a small file, a tick later: the caller's own request, its answer as jQuery gave it
    var small = mkfile(MB, 'small.pdf', 'application/pdf');
    r = await ended(go(small));
    ok('FS-small-sent', kinds() === 'add' && REQ[0].o === r.opts && REQ[0].viaXhr === r.up.xhr && r.state === 'done' && r.args.length === 3 && r.args[0].note.ID === 9 && r.args[1] === 'success' && r.args[2] === REQ[0].x, kinds());
    // ...a refusal too, whole: the box that is wrong and the types as they are now (doc_type), for a small file and a large one
    var no = { status: 400, json: { status: 'error', code: 'doc_type', field: 'doc_type', types: [{ name: 'Award', group: '', months: 12 }], message: 'Not on the list.' } };
    r = await ended(go(small, { what: function (q) { return q.kind === 'add' ? no : null; } }));
    var j = r.args[0].responseJSON;
    ok('FS-refusal-whole-small', r.state === 'fail' && r.args[0] === REQ[0].x && r.args[0].status === 400 && j.field === 'doc_type' && j.types[0].name === 'Award', JSON.stringify(j));
    r = await ended(go(BIG, { what: function (q) { return q.kind === 'add' ? no : null; } }));
    j = r.args[0].responseJSON;
    ok('FS-refusal-whole-large', r.state === 'fail' && kinds() === 'upload_start upload_piece add upload_cancel' && r.args[0] === REQ[2].x && r.args[0].status === 400 && j.field === 'doc_type' && j.types.length === 1, kinds() + ' ' + JSON.stringify(j));
    // ...and an answer that never came (the note may have been saved) reads as one, a refusal made here does not
    r = await ended(go(BIG, { what: function (q) { return q.kind === 'add' ? { status: 0, st: 'error' } : null; } }));
    var lostIs = P.journalNoAnswer(r.args[0], r.args[1]);
    r = await ended(go(gone(MB)));
    ok('FS-lost-answer', lostIs === true && P.journalNoAnswer(r.args[0], r.args[1]) === false, lostIs);
    // a request with no file, or no form: at once, jQuery's own
    r = go(null);
    ok('FS-no-file-at-once', r.atOnce === 1 && r.p === REQ[0].x, r.atOnce);
    await ended(r);
    r = go(small, { data: '{"action":"add"}' });
    ok('FS-no-form-at-once', r.atOnce === 1 && r.p === REQ[0].x, r.atOnce);
    await ended(r);
    // what cannot be attached is not sent, whoever hands it over: the picker's words
    var bad = [];
    for (var c of [['a.docm', 10, 'The file is a Word document with macros (.docm), which the journal does not take. Save it as .docx in Word and attach that.'],
        ['a.exe', 10, 'The file is not a type a note can carry. Accepted: ' + _T.kinds + '.'], ['a.pdf', 0, 'The file is empty.']]) {
        r = await ended(go(mkfile(c[1], c[0])));
        if (r.state !== 'fail' || REQ.length || msg(r) !== c[2] || code(r) !== 'file') bad.push(c[0] + ': ' + kinds() + ' ' + msg(r));
    }
    ok('FS-send-refuses', !bad.length, bad.join(' | '));

    // (2026-12-27, ftidy) a large file that is refused before a byte of it is sent: a report that is full by its own code, as a small file's note is refused; else as one of the file
    var FULL = 'This report has reached the maximum of 500 journal notes. Delete old notes first.', cs = [];
    for (var cj of [{ code: 'cap', message: FULL }, { code: 'disk', message: 'Short of disk space.' }, { message: 'Not on.' }]) { r = await ended(go(BIG, { what: function (q) { return q.kind === 'upload_start' ? { status: 400, json: $.extend({ status: 'error' }, cj) } : null; } })); cs.push(code(r) + ' ' + (msg(r) === cj.message) + ' ' + r.args[0].status + ' ' + of('upload_start').length); }
    ok('FT-full-by-its-code', cs.join() === 'cap true 0 1,upload true 0 1,upload true 0 1', cs.join());

    // the sign-in ran out before a large file was begun: the sign-in server's page, or a dropped connection. A request the page-wide
    // net hears goes out, with no upload to name
    r = await ended(go(BIG, { what: function (q) { return q.kind === 'upload_start' ? { status: 0, st: 'error' } : null; } }));
    u = of('upload_cancel');
    ok('FS-signin-dropped', of('upload_start').length === 4 && u.length === 1 && u[0].global === true && JSON.parse(u[0].o.data).token === '' && r.state === 'fail', kinds());
    r = await ended(go(BIG, { what: function (q) { return q.kind === 'upload_start' ? { status: 200, st: 'parsererror', text: '<html>sign in</html>' } : null; } }));
    u = of('upload_cancel');
    ok('FS-signin-page', of('upload_start').length === 1 && u.length === 1 && u[0].global === true && r.state === 'fail', kinds());

    // Cancel while the upload is being begun: said at once; that request is let finish, and what it began is dropped
    r = go(BIG, { what: function (q) { return q.kind === 'upload_start' ? 'hold' : null; } });
    await until(function () { return REQ.length === 1 && !!bar(); });
    b = bar() && bar().querySelector('.pnb-upbar-cancel');
    if (b) b.click();
    var atClick = r.state, stopped = REQ[0].aborted;
    REQ[0].answer({ status: 200, json: { status: 'success', token: TOK, piece_bytes: 32 * MB, pieces: 1 } });
    await wait(20);
    u = of('upload_cancel');
    ok('FS-cancel-at-start', !!b && atClick === 'fail' && r.args[1] === 'abort' && !stopped && kinds() === 'upload_start upload_cancel' && JSON.parse(u[0].o.data).token === TOK && u[0].global === false, atClick + ' ' + stopped + ' ' + kinds());
    // ...a small file's request is stopped
    r = go(small, { what: function () { return 'hold'; } });
    await until(function () { return REQ.length === 1; });
    r.p.abort();
    ok('FS-cancel-small', r.state === 'fail' && r.args[1] === 'abort' && REQ[0].aborted && REQ.length === 1, kinds());

    // a piece the server does not take 4 times: its words, not the connection's
    var DISK = 'The server could not keep a piece of the file. Nothing was saved: try again later, or tell the Penumbra team.';
    async function piece(a) { return ended(go(BIG, { what: function (q) { return q.kind === 'upload_piece' ? a : null; } })); }
    function said(r, re) { return r.texts.some(function (t) { return re.test(t); }); }
    r = await piece({ status: 500, json: { status: 'error', code: 'disk', message: DISK } });
    ok('FS-words-disk', of('upload_piece').length === 4 && msg(r) === DISK && said(r, /the server could not take a piece: sending it again \(1 of 3\)/) && !said(r, /connection/), msg(r) + ' ' + r.texts.join(' | '));
    r = await piece({ status: 503, json: { status: 'error', message: 'The database is busy.' } });
    ok('FS-words-503', of('upload_piece').length === 4 && msg(r) === 'The database is busy. Nothing was saved: send it again.' && said(r, /could not take a piece/), msg(r));
    r = await piece({ status: 422, json: { status: 'error', code: 'damaged', message: 'A piece of the file arrived damaged.' } });
    ok('FS-words-422', of('upload_piece').length === 4 && msg(r) === 'A piece of the file arrived damaged. Nothing was saved: send it again.' && said(r, /a piece arrived damaged: sending it again/), msg(r));
    r = await piece({ status: 429, json: { status: 'error', message: 'Too many requests.' } });
    ok('FS-words-429', of('upload_piece').length === 1 && msg(r) === 'Too many requests. Nothing was saved: send it again.', msg(r));
    var LOST = /^The file did not get through: the connection was lost, and 3 more tries/, wrong = [];
    for (var a of [{ status: 500, text: '<html>500</html>' }, { status: 502, json: { message: 'gateway' } }, { status: 504, text: '' }, { status: 408, text: '' }, { status: 200, st: 'parsererror', text: '<html>' }]) {
        r = await piece(a);
        if (!LOST.test(msg(r)) || !said(r, /the connection was lost: sending it again/)) wrong.push(a.status + ': ' + msg(r));
    }
    ok('FS-words-lost', !wrong.length, wrong.join(' | '));

    // leaving the page asks while anything is on its way, and not before or after - sent, failed or cancelled
    var q0 = asked(), seen = [];
    for (var f of [small, BIG, null]) {
        r = go(f, { what: function () { return 'hold'; } });
        await until(function () { return REQ.length > 0; });
        seen.push(asked());
        if (f === small) { REQ[0].answer({ status: 200, json: { status: 'success' } }); }
        else if (f === BIG) { r.p.abort(); REQ[0].answer({ status: 0 }); }
        else REQ[0].answer({ status: 500, json: { message: 'no' } });
        await ended(r);
        seen.push(asked());
    }
    await ended(go(gone(MB)));
    ok('FS-leave-asks', q0 === false && seen.join() === 'true,false,true,false,true,false' && asked() === false, q0 + ' ' + seen.join() + ' ' + asked());
    // ...and who stays is not leaving: a failed read counts again a second later. Gone is gone; back again is back
    await wait(1200);
    var l0 = _T.leaving();
    asked();
    var l1 = _T.leaving();
    await wait(1200);
    var l2 = _T.leaving();
    asked(); window.dispatchEvent(new Event('pagehide'));
    await wait(1500);
    var l3 = _T.leaving();
    window.dispatchEvent(new Event('pageshow'));
    ok('FS-stay', !l0 && l1 && !l2 && l3 && !_T.leaving(), [l0, l1, l2, l3, _T.leaving()].join());
}

// ---- the chip: fetch
var ASK = [], GIVE = null;
window.fetch = function (href, init) {
    var q = { href: href, range: ((init && init.headers) || {})['Range'] || null, signal: (init && init.signal) || null };
    ASK.push(q);
    return Promise.resolve(GIVE ? GIVE(q) : null).then(function (r) {
        if (r) return r;
        var h = { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment' }, m = /^bytes=(\d+)-(\d+)$/.exec(q.range || '');
        if (!m) return new Response(new Blob([new Uint8Array(10)]), { status: 200, headers: h });
        var e = Math.min(+m[2], SIZE - 1);
        h['Content-Range'] = 'bytes ' + m[1] + '-' + e + '/' + SIZE;
        return new Response(new Blob([new Uint8Array(e - +m[1] + 1)]), { status: 206, headers: h });
    });
};
var SIZE = 0, CHIPS = document.getElementById('chips');
function chip(id, name, mime, size) { CHIPS.innerHTML = P.journalAttachmentChipHtml(id, name, mime, size, ''); return CHIPS.firstChild; }
async function load(c) { ASK = []; c.click(); await until(function () { return c.getAttribute('aria-busy') !== 'true'; }); }

async function chips() {
    var c;
    // in parts from 8 MB on: 25 MB is what one request carries up, not down
    SIZE = 8 * MB + 1; GIVE = null;
    await load(chip(5, 'scan.pdf', 'application/pdf', SIZE));
    var over = ASK.map(function (q) { return q.range; }).join(' ');
    SIZE = 8 * MB;
    await load(chip(5, 'scan.pdf', 'application/pdf', SIZE));
    ok('FS-parts-from-8', over === 'bytes=0-8388607 bytes=8388608-8388608' && ASK.length === 1 && ASK[0].range === null, over + ' | ' + ASK.length + ' ' + ASK[0].range);
    // the first part asked for again says so (one download in the history); the others, and a first try, do not
    SIZE = 17 * MB; var n = {};
    GIVE = function (q) { n[q.range] = (n[q.range] || 0) + 1; return n[q.range] === 1 && !/^bytes=8388608/.test(q.range) ? new Response('', { status: 502 }) : null; };
    await load(chip(5, 'scan.pdf', 'application/pdf', SIZE));
    var u = 'manage_journal.php?action=attachment&note_id=5';
    ok('FS-parts-again', ASK.map(function (q) { return q.href.replace(u, ''); }).join() === ',&again=1,,,' && ASK.every(function (q) { return q.href.indexOf(u) === 0; }) && ASK[4].range === ASK[3].range, JSON.stringify(ASK));
    GIVE = null;
    // "Opening…" beside the size after 300 ms, until it is saved or has failed; aria-busy at once; a quick one shows nothing
    var rel = null, cs = function (p) { return getComputedStyle(c, p || null); };
    for (var fails of [false, true]) {
        c = chip(6, 'picture.png', 'image/png', 5000); ASK = []; T.said = [];
        GIVE = function () { return new Promise(function (res) { rel = res; }); };
        var size0 = c.querySelector('.journal-attach-size').textContent, plain = cs('::after').content;
        c.click();
        var busy0 = c.getAttribute('aria-busy'), cls0 = c.classList.contains('is-loading');
        await wait(150);
        var cls1 = c.classList.contains('is-loading');
        await wait(250);
        var word = cs('::after').content, cur = cs().cursor, size1 = c.querySelector('.journal-attach-size').textContent;
        c.click();   // a second click asks for nothing more
        rel(fails ? new Response('{"message":"Not there."}', { status: 404, headers: { 'Content-Type': 'application/json' } }) : new Response(new Blob(['x']), { status: 200 }));
        await until(function () { return c.getAttribute('aria-busy') !== 'true'; });
        ok('FS-opening-' + (fails ? 'failed' : 'saved'), busy0 === 'true' && !cls0 && !cls1 && plain === 'none' && word === '"Opening\u2026"' && cur === 'progress' && size1 === size0 && ASK.length === 1
            && !c.classList.contains('is-loading') && cs('::after').content === 'none' && T.said.length === (fails ? 1 : 0), [busy0, cls0, cls1, plain, word, cur, size1, ASK.length, T.said.length].join(' '));
    }
    c = chip(6, 'quick.pdf', 'application/pdf', 5000); GIVE = null; var ever = false;
    var mo = new MutationObserver(function () { if (c.classList.contains('is-loading')) ever = true; });
    mo.observe(c, { attributes: true });
    await load(c); await wait(600); mo.disconnect();
    ok('FS-opening-quick', !ever && !c.classList.contains('is-loading'), ever);
    // a picture over 10 MB is fetched whole for a preview: none promised, none made
    var img = [[10 * MB, 'image/png'], [10 * MB + 1, 'image/png'], [undefined, 'image/jpeg'], [500, 'application/pdf']].map(function (a) { return /is-image/.test(chip(7, 'a.png', a[1], a[0]).className); });
    ok('FS-large-picture', img.join() === 'true,false,true,false', img.join());
    // a long name ends in dots inside its column
    CHIPS.innerHTML = '<div style="width:300px">' + P.journalAttachmentChipHtml(8, new Array(20).join('long name ') + '.pdf', 'application/pdf', 5000, '') + '</div>';
    var w = CHIPS.firstChild.getBoundingClientRect(), r = CHIPS.querySelector('a').getBoundingClientRect(), sz = CHIPS.querySelector('.journal-attach-size').getBoundingClientRect();
    ok('FS-chip-in-column', r.right <= w.right + 0.5 && r.width > 200 && sz.right < r.right && sz.width > 10, r.right + ' in ' + w.right);
}

// ---- the preview of a picture
function hover(el) { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); }
function leave(el) { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })); }
function pop() { var p = document.getElementById('pnbAttachPreviewPop'); return p && p.style.display !== 'none' ? p : null; }
async function preview() {
    var c = chip(11, 'a.png', 'image/png', 5000), got = [];
    c.addEventListener('click', function (e) { got.push([e.ctrlKey, e.metaKey, e.shiftKey, e.bubbles, e.cancelable].join()); if (e.ctrlKey || e.shiftKey) e.preventDefault(); });
    hover(c);
    await wait(400);
    var p = pop(), im = p && p.querySelector('img');
    ASK = []; GIVE = null;
    if (im) {
        im.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        im.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        im.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
    }
    await wait(20);
    ok('FS-preview-click', !!im && got.join(' ') === 'false,false,false,true,true true,false,false,true,true false,false,true,true,true' && ASK.length === 1 && /note_id=11$/.test(ASK[0].href) && !!pop(), got.join(' ') + ' ' + ASK.length);
    // another chip's preview: its own click
    c.remove();
    if (im) im.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    ok('FS-preview-chip-gone', got.length === 3, got.length);
    leave(c); if (p) p.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
    await wait(300);
    // the chip goes, or is hidden, before the preview comes: none, and its picture is not asked for
    var left = [], drawn = 0, mo = new MutationObserver(function () { drawn++; });
    if (p) mo.observe(p, { childList: true });
    for (var how of ['removed', 'display', 'visibility']) {
        c = chip(12, 'b.png', 'image/png', 5000);
        hover(c);
        await wait(60);
        if (how === 'removed') c.remove(); else if (how === 'display') CHIPS.style.display = 'none'; else CHIPS.style.visibility = 'hidden';
        await wait(500);
        if (pop() || drawn) { left.push(how); if (pop()) pop().style.display = 'none'; }
        CHIPS.style.display = ''; CHIPS.style.visibility = '';
    }
    mo.disconnect();
    ok('FS-preview-none', !!p && !left.length, left.join());
    // ...or while its picture is on the way: closed when it comes
    c = chip(13, 'c.png', 'image/png', 5000);
    hover(c); await wait(400);
    var was = !!pop(); im = pop() && pop().querySelector('img');
    c.remove();
    $(im).trigger('load');
    ok('FS-preview-late', was && !pop(), was + ' ' + !!pop());
    c = chip(14, 'd.png', 'image/png', 5000);
    hover(c); await wait(400);
    var shows = !!pop() && /note_id=14$/.test(pop().querySelector('img').getAttribute('src'));
    leave(c); await wait(300);
    ok('FS-preview-as-before', shows && !pop(), shows);
    // the chip goes, or is hidden, while its preview is up and the pointer rests: no pointer leaves it, and the preview goes at the next move (a move
    // over a chip that is there closes nothing)
    var move = function () { document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true })); }, kept = [];
    left = [];
    for (how of ['removed', 'display', 'visibility']) {
        c = chip(15, 'e.png', 'image/png', 5000);
        hover(c); await wait(400); move();
        if (pop()) kept.push(how);
        if (how === 'removed') c.remove(); else if (how === 'display') CHIPS.style.display = 'none'; else CHIPS.style.visibility = 'hidden';
        move();
        if (pop()) { left.push(how); pop().style.display = 'none'; }
        CHIPS.style.display = ''; CHIPS.style.visibility = '';
    }
    ok('FS-preview-chip-goes', kept.length === 3 && !left.length, kept.join() + ' | ' + left.join());
    // one picture's preview is up, the pointer goes on to another whose chip goes before its own comes: neither preview is left
    c = chip(16, 'f.png', 'image/png', 5000);
    var c2 = document.createElement('div'); c2.innerHTML = P.journalAttachmentChipHtml(17, 'g.png', 'image/png', 5000, ''); CHIPS.appendChild(c2); c2 = c2.firstChild;
    hover(c); await wait(400); was = !!pop();
    leave(c); hover(c2); await wait(60); c2.remove(); await wait(400);
    ok('FS-preview-another-gone', was && c.isConnected && !pop(), was + ' ' + c.isConnected + ' ' + !!pop());
    if (pop()) pop().style.display = 'none';
}

// ---- a file picked, dropped, pasted
var ROOM = document.getElementById('room'), IMPORTED = [];
document.addEventListener('drop', function (e) { IMPORTED.push(e.dataTransfer.files.length); });
function dtOf(files) { var dt = new DataTransfer(); files.forEach(function (f) { dt.items.add(f); }); return dt; }
function room(composerShown) {
    ROOM.innerHTML = '<div id="journalLightbox" style="position:fixed;left:50px;top:50px;width:600px;height:400px;background:#fff"><div class="lightbox-content" style="width:500px;height:300px">'
        + '<div id="journalComposer" class="journal-composer"' + (composerShown ? '' : ' style="display:none"') + '><span class="journal-attach-btn">Attach<input type="file" class="journal-attach-input"></span><span class="journal-attach-selected"></span></div>'
        + '<div id="versionForm"><input type="file" class="jf-nv-file"></div></div></div>';
    IMPORTED = []; T.said = []; T.overlayReset = 0;
}
function drag(type, x, y, files) {
    var e = new DragEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dtOf(files) });
    document.body.dispatchEvent(e);
    return e;
}
function sel() { return ROOM.querySelector('.journal-attach-selected'); }
function inp() { return ROOM.querySelector('.journal-attach-input'); }
async function picking() {
    var DOCM = mkfile(9, 'consent <b>.docm'), PDF = mkfile(9, 'scan.pdf', 'application/pdf'), EMPTY = mkfile(0, 'none.pdf', 'application/pdf'), EXE = mkfile(9, 'x.exe');
    var W = { docm: '\u201cconsent <b>.docm\u201d is a Word document with macros (.docm), which the journal does not take. Save it as .docx in Word and attach that.',
        empty: '\u201cnone.pdf\u201d is empty.', exe: '\u201cx.exe\u201d is not a type a note can carry. Accepted: ' + _T.kinds + '.' };
    // picked: refused in those words, and the input let go; else its pill
    room(true); var out = [];
    [DOCM, EMPTY, EXE, PDF].forEach(function (f) { inp().files = dtOf([f]).files; $(inp()).trigger('change'); out.push(sel().textContent + '#' + inp().files.length); });
    ok('FS-pick', out[0] === W.docm + '#0' && out[1] === W.empty + '#0' && out[2] === W.exe + '#0' && /^scan\.pdf/.test(out[3]) && /#1$/.test(out[3]) && !sel().querySelector('.journal-attach-toobig'), out.join(' | '));
    // dropped on the panel with its note box shown: the same words, beside the file already there; the import hears nothing
    var e = drag('dragover', 100, 100, [DOCM]), lit = !!ROOM.querySelector('.journal-drop-target'), armed = document.body.classList.contains('journal-drop-armed');
    drag('drop', 100, 100, [DOCM]);
    ok('FS-drop-refused', e.defaultPrevented && lit && armed && sel().querySelector('.journal-attach-toobig').textContent === W.docm && inp().files[0].name === 'scan.pdf' && !IMPORTED.length && !document.body.classList.contains('journal-drop-armed'), sel().textContent + ' ' + IMPORTED);
    room(true);
    drag('drop', 100, 100, [EMPTY]);
    var one = sel().textContent;
    drag('drop', 100, 100, [PDF, EXE]);
    ok('FS-drop-taken', one === W.empty && inp().files.length === 1 && inp().files[0].name === 'scan.pdf' && /One file per note: the first one is attached\./.test(sel().textContent) && !IMPORTED.length, one + ' | ' + sel().textContent);
    // pasted: an empty picture is refused in the same words
    room(true);
    _T.paste(ROOM.querySelector('.journal-composer'), { files: [mkfile(0, 'shot.png', 'image/png')] });
    ok('FS-paste-refused', sel().textContent === '\u201cshot.png\u201d is empty.' && !inp().files.length, sel().textContent);
    // (2026-12-25, jfkinds) a photo, a scan and two emails, picked and dropped; a picture pasted without a name of its own is named for what it is
    out = [];
    ['IMG_1.HEIC', 'Scan.tiff', 'Fit test.msg', 'RE fit.eml'].forEach(function (n) {
        var x = mkfile(9, n);
        room(true); inp().files = dtOf([x]).files; $(inp()).trigger('change'); out.push(inp().files.length);
        room(true); drag('drop', 100, 100, [x]); out.push(inp().files.length && inp().files[0].name === n ? 1 : 0);
    });
    ok('JK-pick-and-drop', out.join('') === '11111111', out.join(''));
    out = [['image.tiff', 'image/tiff'], ['image.tif', 'image/tiff'], ['image.heic', 'image/heic'], ['image.heif', 'image/heif'], ['image.png', 'image/png'], ['image.jpeg', 'image/jpeg'], ['IMG_1.heic', 'image/heic']].map(function (x) {
        room(true); _T.paste(ROOM.querySelector('.journal-composer'), { files: [mkfile(9, x[0], x[1])] });
        return inp().files.length ? inp().files[0].name.replace(/^pasted-\d{4}-\d\d-\d\d-\d{4}\./, 'P.') : sel().textContent;
    });
    ok('JK-paste-names', out.join() === 'P.tif,P.tif,P.heic,P.heif,P.png,P.jpg,IMG_1.heic', out.join());
    // dropped outside the panel, or with the panel shut: the import's, as before
    room(true);
    drag('drop', 900, 500, [PDF]);
    var outside = IMPORTED.length;
    document.getElementById('journalLightbox').style.display = 'none';
    drag('drop', 100, 100, [PDF]);
    ok('FS-drop-import', outside === 1 && IMPORTED.length === 2 && !inp().files.length, outside + ' ' + IMPORTED.length);

    // ---- the panel on its Files tab: the note box is out of sight
    // no word from penumbra_journal.js on where it goes (an older one, or none can take it): not the import's, and said
    var res = [];
    for (var which of ['missing', 'none', 'throws']) {
        room(false);
        if (which === 'missing') delete P.journalPanelDropInput; else P.journalPanelDropInput = which === 'none' ? function () { return null; } : function () { throw new Error('x'); };
        e = drag('dragover', 100, 100, [PDF]);
        var unlit = !ROOM.querySelector('.journal-drop-target') && document.body.classList.contains('journal-drop-armed') && e.defaultPrevented;
        drag('drop', 100, 100, [PDF]);
        if (!unlit || IMPORTED.length || T.said.length !== 1 || !/The file was not attached: nothing here takes a file now/.test(T.said[0]) || T.overlayReset !== 1) res.push(which + ': ' + unlit + ' ' + IMPORTED + ' ' + T.said);
    }
    ok('FS-panel-no-place', !res.length, res.join(' | '));
    // an open New version form: its input, and its own handler
    var asks = [], changed = 0;
    room(false);
    var nv = ROOM.querySelector('.jf-nv-file');
    $(nv).on('change', function () { changed++; });
    P.journalPanelDropInput = function (peek) { asks.push(!!peek); return nv; };
    drag('dragover', 100, 100, [PDF, EXE]);
    lit = !!ROOM.querySelector('.journal-drop-target');
    var before = asks.join();
    drag('drop', 100, 100, [PDF, EXE]);
    ok('FS-panel-version', lit && before === 'true' && asks[asks.length - 1] === false && asks.filter(function (a) { return !a; }).length === 1 && nv.files.length === 1 && nv.files[0].name === 'scan.pdf' && changed === 1
        && !IMPORTED.length && !inp().files.length && T.said.length === 1 && /One file per version/.test(T.said[0]), before + ' ' + asks.join() + ' ' + changed + ' ' + T.said);
    // none open: the Notes tab is shown and its note box has the file, or the words why not, beside the file already there
    room(false);
    P.journalPanelDropInput = function (peek) { if (!peek) document.getElementById('journalComposer').style.display = ''; return inp(); };
    drag('dragover', 100, 100, [PDF]);
    var still = document.getElementById('journalComposer').style.display;
    drag('drop', 100, 100, [PDF]);
    var got = inp().files.length === 1 && /^scan\.pdf/.test(sel().textContent);
    document.getElementById('journalComposer').style.display = 'none';
    drag('drop', 100, 100, [DOCM]);
    ok('FS-panel-note-box', still === 'none' && got && sel().querySelector('.journal-attach-toobig').textContent === W.docm && inp().files.length === 1 && inp().files[0].name === 'scan.pdf' && !IMPORTED.length && !T.said.length, still + ' ' + got + ' ' + sel().textContent);
    delete P.journalPanelDropInput;

    // a picked file's pill: the name first, in dots when it is long, its x always inside it and in reach
    room(true);
    ROOM.querySelector('.journal-composer').style.width = '260px';
    var LONG = mkfile(9, new Array(12).join('long name ') + '.pdf', 'application/pdf');
    inp().files = dtOf([LONG]).files; $(inp()).trigger('change');
    var pill = sel().querySelector('.journal-attach-pill'), x = pill.querySelector('.journal-attach-clear'), nm = pill.firstChild, pr = pill.getBoundingClientRect(), xr = x.getBoundingClientRect();
    var hit = document.elementFromPoint((xr.left + xr.right) / 2, (xr.top + xr.bottom) / 2);
    ok('FS-pill', nm.className === 'journal-attach-pill-name' && nm.textContent === LONG.name && nm.title === LONG.name && nm.scrollWidth > nm.clientWidth && xr.right <= pr.right + 0.5 && hit === x, pr.right + ' ' + xr.right + ' ' + (hit && hit.className));
    x.click();
    ok('FS-pill-x', !inp().files.length && sel().innerHTML === '', sel().innerHTML);
    ROOM.innerHTML = '';
}

// ---- the sign-in dialog over the journal panel: the panel, and what is typed in it, stay
async function signIn() {
    ROOM.innerHTML = '<div id="journalLightbox" class="help-lightbox" style="display:flex"><textarea id="typed">half a note</textarea></div><div id="other" class="help-lightbox" style="display:flex">x</div>';
    $.fx.off = true;   // no frames are drawn here, so a fade would never end
    handleSessionExpiredError();
    $.fx.off = false;
    await wait(100);
    var lb = document.getElementById('journalLightbox'), box = document.getElementById('ssoRefreshLightbox');
    ok('FS-signin-panel-stays', getComputedStyle(lb).display === 'flex' && getComputedStyle(lb).opacity === '1' && document.getElementById('typed').value === 'half a note' && getComputedStyle(document.getElementById('other')).display === 'none'
        && !!box && box.contains(document.activeElement) && +getComputedStyle(box).zIndex > (+getComputedStyle(lb).zIndex || 0), getComputedStyle(lb).display + ' ' + getComputedStyle(lb).opacity + ' other ' + getComputedStyle(document.getElementById('other')).display + ' ' + (box && getComputedStyle(box).zIndex) + ' over ' + getComputedStyle(lb).zIndex + ' focus ' + (document.activeElement && (document.activeElement.id || document.activeElement.tagName)));
    if (box) box.remove();
    ROOM.innerHTML = '';
}

// ---- the helpers the card, the panel and the Files tab call
function helpers() {
    var bad = [], i, t;
    // journalNoAnswer: no answer with words of its own
    var x = function (st, j, txt) { return { status: st, statusText: '', responseJSON: j, responseText: txt || '' }; }, M = { message: 'No.' };
    t = [[x(0), 'error', true], [x(408), 'error', true], [x(502, null, '<html>'), 'error', true], [x(503), 'error', true], [x(504), 'error', true], [x(0), 'timeout', true], [undefined, 'error', true],
        [x(0), 'abort', false], [{ status: 0, statusText: 'abort' }, 'error', false], [x(503, M), 'error', false], [x(0, M), 'error', false], [x(500), 'error', false], [x(403), 'error', false], [x(409, M), 'error', false]];
    for (i = 0; i < t.length; i++) if (P.journalNoAnswer(t[i][0], t[i][1]) !== t[i][2]) bad.push(i);
    ok('FS-no-answer', !bad.length, bad.join());
    // journalFindSaved: one of mine, not known before, with this text, thread and file
    var N = function (o) { return $.extend({ ID: 5, CREATED_BY: 'ME', NOTE_TEXT: 'See the\r\nscan ', PARENT_ID: null, ATTACH_NAME: 'a.pdf', ATTACH_SIZE: '9', CREATED_AT: '2026-12-23 10:00:00' }, o || {}); };
    var S = { text: ' See the\nscan', by: 'me', parent: null, file: { size: 9 } }, id = function (b, a, s) { var n = P.journalFindSaved(b, a, s); return n ? n.ID : null; };
    var f = [id({}, [N()], S) === 5, id({ 5: 0 }, [N()], S) === null, id({ 5: 1 }, [N()], S) === null, id(null, [N({ CREATED_BY: 'you' })], S) === null, id({}, [N({ NOTE_TEXT: 'See' })], S) === null,
        id({}, [N({ PARENT_ID: 3 })], S) === null, id({}, [N({ PARENT_ID: '3' })], $.extend({}, S, { parent: 3 })) === 5, id({}, [N({ ATTACH_SIZE: 8 })], S) === null, id({}, [N({ ATTACH_NAME: '' })], S) === null,
        id({}, [N()], $.extend({}, S, { file: null })) === null, id({}, [N({ ATTACH_NAME: null })], $.extend({}, S, { file: null })) === 5, id({}, [N({ ID: 6 }), N({ ID: 7, CREATED_AT: '2026-12-23 10:00:05' }), N({ ID: 8 })], S) === 7,
        id({}, null, S) === null, id({}, [null, N()], S) === 5];
    ok('FS-find-saved', f.indexOf(false) < 0, f.join());
    // journalAttachRefusal
    var R = function (n, s, ty) { return P.journalAttachRefusal({ name: n, size: s === undefined ? 9 : s, type: ty || '' }); };
    f = [R('a.pdf') === '', R('A.PDF') === '', R('scan', 9, 'application/pdf') === '', R('a.docx') === '', R('a.log') === '', R('a.pdf', 100 * MB) === '', R('a.pdf', 100 * MB + 1) === 'is too large (max 100 MB).', R('a.pdf', 0) === 'is empty.',
        R('a.XLSM') === 'is an Excel workbook with macros (.xlsm), which the journal does not take. Save it as .xlsx in Excel and attach that.', R('a.ppam') === 'is a PowerPoint add-in (.ppam), which the journal does not take.',
        R('a.svg') === 'is not a type a note can carry. Accepted: ' + _T.kinds + '.', R('noext') === 'is not a type a note can carry. Accepted: ' + _T.kinds + '.', R('a.constructor').indexOf('is not a type') === 0, R('a.docm', 0, 'application/pdf').indexOf('is a Word document') === 0,
        R('letter.docx.') === '', R('Notes.LOG . ') === '', R('a.docm.').indexOf('is a Word document with macros (.docm)') === 0, R('a.docx.x').indexOf('is not a type') === 0, R('...').indexOf('is not a type') === 0];
    ok('FS-refusal', f.indexOf(false) < 0, f.join());
    // (2026-12-25, jfkinds) emails, iPhone photos and TIFF scans, by their names; what only sounds like one is not taken
    f = ['Fit test.msg', 'RE fit.EML', 'Scan.tif', 'SCAN.TIFF', 'IMG_1.HEIC', 'img.heif', 'mail.msg. '].filter(function (n) { return R(n) !== ''; })
        .concat(['page.mht', 'mail.pst', 'mail.mbox', 'pic.avif', 'pic.bmp', 'raw.nef', 'clip.mov', 'a.msgx', 'a.tiffs', 'msg', 'heic'].filter(function (n) { return R(n).indexOf('is not a type a note can carry.') !== 0; }));
    ok('JK-kinds', !f.length, f.join());
    // the file box's list: HEIC is on it, but not in Apple's own browsers (there a photo picked comes as a JPEG), and never by its type: with image/heic on it Safari makes HEIC of a JPEG
    var box = function (v) { return new Function('navigator', _T.accept + '\nreturn JOURNAL_ATTACH_ACCEPT;')({ vendor: v }).split(','); };
    var google = box('Google Inc.'), apple = box('Apple Computer, Inc.'), firefox = box(''), none = box(undefined);
    ok('JK-file-box', google.slice(-2).join() === '.heic,.heif' && firefox.join() === google.join() && none.join() === google.join() && google.slice(0, -2).join() === apple.join()
        && ['.tif', '.tiff', '.msg', '.eml'].every(function (x) { return apple.indexOf(x) > 0; }) && !/hei[cf]|image\/\*/.test(apple.join()) && !/image\/hei|image\/\*/.test(google.join()) && P.journalAttachAccept === google.join(), google.join() + ' | ' + apple.join());
    // journalDatesWrong: half typed, a year not in full, an end before its beginning - and nothing else
    ROOM.innerHTML = '<div id="form" class="journal-docform journal-docrow">' + P.dayBox.html('Dated', 'journal-doc-date', '', { tip: '' })
        + P.dayBox.html('Expires', 'journal-doc-exp', '', { tip: '' }) + '</div><label><span>Months</span><input type="number" id="mo" aria-label="Valid for, in months"></label>';
    var form = document.getElementById('form'), dd = form.querySelector('.journal-doc-date'), ex = form.querySelector('.journal-doc-exp'), mo = document.getElementById('mo');
    var half = function (el, on) { if (on) typedInPart(el); else typedNoMore(el); };   // (daybox) days_lift.py
    var say = function (s) { var w = P.journalDatesWrong(s); return w ? (w.el === dd ? 'dated' : (w.el === ex ? 'expires' : (w.el === mo ? 'months' : '?'))) + ': ' + w.message : ''; };
    var g = [say(form)];
    half(dd, true); g.push(say($(form))); half(dd, false);
    dd.value = '12/31/26'; g.push(say(form));
    dd.value = '2026-06-01'; ex.value = '2026-05-31'; g.push(say(form)); g.push(say(ROOM));
    ex.value = '2026-06-01'; g.push(say(form));
    half(mo, true); g.push(say(ROOM)); mo.disabled = true; g.push(say(ROOM)); half(mo, false);
    g.push(P.journalDatesWrong(null));
    ok('FS-dates', g[0] === '' && g[1] === 'dated: \u201cDated\u201d: \u201c2/3\u201d is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027, or clear the box.' && g[2] === 'dated: \u201cDated\u201d: type the year in full, with four digits.'
        && g[3] === 'expires: A file cannot expire before its own date: change one of the two dates.' && g[4] === g[3] && g[5] === '' && g[6] === 'months: \u201cValid for, in months\u201d is not finished: type a number, or clear it.' && g[7] === '' && g[8] === null, g.join(' | '));
    // journalDocTypesSet: the list changes under a file already picked: its picker offers the new one, and what was picked, typed and written stays
    room(true);
    P.journalDocTypesSet([{ name: 'Award', group: 'Legal', months: 12 }, { name: 'Permit', group: '', months: 6 }]);
    ROOM.querySelector('.journal-composer').insertAdjacentHTML('beforeend', '<textarea class="t">words</textarea>');
    inp().files = dtOf([mkfile(9, 'scan.pdf')]).files; $(inp()).trigger('change');
    var ty = ROOM.querySelector('.journal-doc-type'), rowEl = ROOM.querySelector('.journal-docrow'), date = rowEl.querySelector('.journal-doc-date'), exp = rowEl.querySelector('.journal-doc-exp'), pick = function () { var o = ty.options[ty.selectedIndex]; return o.textContent; };
    date.value = '1/31/2026';
    ty.selectedIndex = Array.prototype.findIndex.call(ty.options, function (o) { return o.getAttribute('data-name') === 'Award'; }); $(ty).trigger('change');
    var s = [pick() + ' ' + $(exp).day()];
    P.journalDocTypesSet([{ name: 'award', group: 'legal', months: 1 }, { name: 'New', group: '', months: null }]);
    s.push(pick() + ' ' + $(exp).day() + ' ' + ty.options.length);
    P.journalDocTypesSet([{ name: 'New', group: '', months: null }]);
    s.push(pick() + ' ' + $(exp).day() + ' ' + ty.options.length);
    var sent = new FormData(); P.journalDocAppend(sent, ROOM);
    s.push(sent.get('doc_type') + '/' + sent.get('doc_group') + ' ' + sent.get('doc_date') + '/' + sent.get('expires_on') + ' ' + inp().files.length + ' ' + ROOM.querySelector('.t').value);
    ok('FS-types-set', s[0] === 'Award (1 year) 2027-01-31' && s[1] === 'award (1 month) 2026-02-28 3' && s[2] === 'award (no longer on the list) 2026-02-28 3' && s[3] === 'award/legal 2026-01-31/2026-02-28 1 words', s.join(' | '));
    // ...an expiry typed over stays
    P.journalDocTypesSet([{ name: 'Award', group: 'Legal', months: 12 }]);
    exp.value = '2030-01-01'; $(exp).trigger('input');
    P.journalDocTypesSet([{ name: 'Award', group: 'Legal', months: 24 }]);
    ok('FS-types-typed-date', $(exp).day() === '2030-01-01' && pick() === 'Award (2 years)', exp.value + ' ' + pick());
    P.journalDocTypesSet([]);
    // journalDocSync: a stored file's months count from the day it was added, until it has a date of its own
    ROOM.innerHTML = '<div class="journal-docrow" data-months="12" data-added="2026-03-15">' + P.dayBox.html('Dated', 'journal-doc-date', '', { tip: '' }) + P.dayBox.html('Expires', 'journal-doc-exp', '', { tip: '' }) + '<span class="journal-doc-hint"></span></div>';
    var row = ROOM.firstChild; dd = row.querySelector('.journal-doc-date'); ex = row.querySelector('.journal-doc-exp'); var h = row.querySelector('.journal-doc-hint');
    P.journalDocSync(row, 'type'); s = [$(ex).day() + ' ' + h.textContent];
    dd.value = '2025-01-01'; P.journalDocSync(row, 'date'); s.push($(ex).day() + ' ' + h.textContent);
    row.removeAttribute('data-added'); dd.value = ''; P.journalDocSync(row, 'date');
    var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    s.push($(ex).day() === P.journalAddMonths(today, 12) ? h.textContent : ex.value);
    ok('FS-doc-added', s[0] === '2027-03-15 Expires 1 year after the day it was added.' && s[1] === '2026-01-01 Expires 1 year after its date.' && s[2] === 'Expires 1 year after today.', s.join(' | '));
    ROOM.innerHTML = '';
    // journalDeleteBar: what the server would refuse the note's author, and why
    var A = { ID: 1, CREATED_BY: 'me', NOTE_TEXT: 'Mine', SCOPE: 'report' }, F = { ID: 2, PARENT_ID: 1, CREATED_BY: 'lee', AUTHOR_NAME: 'Lee', ATTACH_NAME: 'a.pdf' }, G = { ID: 3, PARENT_ID: 1, CREATED_BY: 'kim', AUTHOR_NAME: 'Kim', ATTACH_NAME: 'b.pdf' };
    var B = function (ns, n) { return P.journalDeleteBar(ns, n || ns[0]); }, w = function (o, n) { return $.extend({}, n, o); };
    s = [B([A]), B([A, w({ ATTACH_NAME: '' }, F)]), B([A, w({ CREATED_BY: 'ME' }, F)]), B([A, F]), B([A, F, G]), B([A, F], F), B([w({ IS_PRIVATE: 1 }, A), F]), B([w({ IS_PRIVATE: 1 }, A), F, G]), B([A, w({ ID: 4, PARENT_ID: 99 }, F)])];
    penumbra_vars = { canEditReport: true }; s.push(B([A, F])); penumbra_vars = { isGlobalAdmin: true }; s.push(B([A, F])); penumbra_vars = {};
    T.sharedOn = true;
    s.push(B([w({ SCOPE: 'row' }, A), w({ ATTACH_NAME: '' }, F)]), B([w({ SCOPE: 'row', NOTE_TEXT: '', ATTACH_NAME: 'mine.pdf' }, A), F]), B([w({ SCOPE: 'row' }, A)]), B([w({ SCOPE: 'row', NOTE_TEXT: '' }, A), F]));
    T.sharedOn = false;
    ok('FS-delete-bar', s[0] === '' && s[1] === '' && s[2] === '' && s[3] === 'This thread has a file other people added, so only the report\'s owner or editors can delete it.' && /^This thread has files other people added/.test(s[4]) && s[5] === ''
        && s[6] === 'Lee added a file to this thread. Once they have deleted their reply, you can delete the thread.' && s[7] === 'Lee and Kim added files to this thread. Once they have each deleted their reply, you can delete the thread.' && s[8] === ''
        && s[9] === '' && s[10] === '' && /^Other people added files or replies to this row's note/.test(s[11]) && /^Other people answered this file's note/.test(s[12]) && s[13] === ''
        && s[14] === 'Other people added files or replies to this row\'s note, so only the report\'s owner or editors can delete it.', s.join(' | '));   // neither text nor file
}

// <stops.js>
// (2026-12-27, ftidy) a download that lasts can be cancelled, beside its chip; a chip drawn anew meanwhile shows it too; cancelled, nothing is saved or said.
// (This page's clock leaps while a file is read: a time can be too long here, never too short. How soon: client_tidy_tests.js.)
async function stops() {
    var c, at0, held = [], html = function (id, name, size, sha) { return P.journalAttachmentChipHtml(id, name, 'application/pdf', size, sha || ''); };
    var stop = function (x) { var n = (x || c).nextElementSibling; return n && n.classList.contains('journal-attach-stop') ? n : null; };
    var look = function (x) { x = x || c; return [x.getAttribute('aria-busy') || '-', x.classList.contains('is-loading') ? 'loading' : '-', x.classList.contains('is-counted') ? 'counted' : '-', x.querySelector('.journal-attach-size').textContent, stop(x) ? stop(x).textContent : '-'].join(' '); };
    var hold = function (q) { return new Promise(function (res, rej) { held.push(res); if (q.signal) q.signal.addEventListener('abort', function () { q.aborted = true; rej(new DOMException('aborted', 'AbortError')); }); }); };
    var file = function (s) { return new Response(new Blob([s || 'x']), { status: 200 }); }, reset = function () { ASK = []; held = []; T.said = []; T.saves = []; T.clicks = []; };
    var cancel = function (x) { return until(function () { return !!stop(x); }); };
    // one request: after two seconds, not before
    GIVE = hold; reset(); c = chip(11, 'slow "a".pdf', 'application/pdf', 5000);
    var was = look(), t0 = Date.now(), t1, t2; c.click(); await until(function () { return look() !== 'true - - 4.9 KB -'; }); t1 = Date.now() - t0; var early = look();
    for (var again = 0; again < 4 && t1 >= 2000; again++) {   // (2026-12-28, jbtn) the clock leapt over both moments at once: once more
        if (stop()) { stop().click(); await wait(400); }
        reset(); c = chip(11, 'slow "a".pdf', 'application/pdf', 5000); was = look(); t0 = Date.now(); c.click(); await until(function () { return look() !== 'true - - 4.9 KB -'; }); t1 = Date.now() - t0; early = look();
    }
    await until(function () { return look() !== early; }); t2 = Date.now() - t0; var later = look(), b = stop();
    ok('FT-stop-after-a-while', was === '- - - 4.9 KB -' && early === 'true loading - 4.9 KB -' && t1 >= 300 && later === 'true loading - 4.9 KB Cancel' && t2 >= 2000 && b.type === 'button' && b.getAttribute('aria-label') === 'Cancel the download of slow "a".pdf', [was, early, t1, later, t2, b && b.outerHTML].join(' / '));
    b.focus(); b.click(); await wait(400);
    ok('FT-stop', ASK.length === 1 && ASK[0].aborted && look() === was && !T.said.length && !T.clicks.length && document.activeElement === c, [ASK.length, ASK[0].aborted, look(), T.said, T.clicks.length].join(' / '));
    GIVE = null; await load(c); await wait(20);
    ok('FT-stop-then-again', T.clicks.length === 1 && look() === was && !T.said.length, T.clicks.length + ' ' + look());
    // ...or at once: what was cancelled does not end the one that runs
    GIVE = hold; reset(); c.click(); await cancel(); stop().click(); c.click(); await until(function () { return look() !== 'true - - 4.9 KB -'; }); at0 = look(); held[1](file()); await until(function () { return !c.getAttribute('aria-busy'); }); await wait(20);
    ok('FT-stop-then-at-once', ASK.length === 2 && ASK[0].aborted && !ASK[1].aborted && at0 === 'true loading - 4.9 KB -' && T.clicks.length === 1 && look() === was && !T.said.length, [ASK.length, at0, T.clicks.length, look()].join(' / '));
    // in parts: how much is in stands where the size does, no "Opening…" beside it; Cancel sooner; nothing more is asked for after it
    SIZE = 20 * MB; GIVE = function (q) { return /^bytes=0-/.test(q.range) ? null : hold(q); }; reset();
    c = chip(12, 'big.pdf', 'application/pdf', SIZE); was = look(); t0 = Date.now(); c.click(); await until(function () { return ASK.length === 2; });
    await until(function () { return look().indexOf('counted') > 0; }); early = look(); await cancel(); t1 = Date.now() - t0; later = look(); var after = getComputedStyle(c, '::after').content;
    ok('FT-stop-parts-after-a-while', /^true (loading|-) counted 8\.0 MB of 20\.0 MB -$/.test(early) && later === 'true loading counted 8.0 MB of 20.0 MB Cancel' && t1 >= 600 && after === 'none', [early, later, t1, after].join(' / '));
    stop().click(); await wait(9000);
    ok('FT-stop-parts', ASK.length === 2 && ASK[1].aborted && look() === was && !T.said.length && !T.clicks.length, [ASK.length, look(), T.said, T.clicks.length].join(' / '));
    // ...also while a part that failed waits to be asked for again
    reset(); c = chip(13, 'big.pdf', 'application/pdf', SIZE); c.click(); await until(function () { return ASK.length === 2 && !!stop(); }); held[0](new Response('', { status: 502 })); await wait(0); await wait(0); var n = ASK.length; stop().click(); await wait(9000);
    ok('FT-stop-between-two-tries', n === 2 && ASK.length === 2 && look() === '- - - 20.0 MB -' && !T.said.length, [n, ASK.length, look(), T.said].join(' / '));
    // the list drawn anew meanwhile: the new chip shows it, and both are as before once it is there
    GIVE = hold; reset(); c = chip(14, 'x.pdf', 'application/pdf', 5000); var c1 = c; c.click(); await cancel();
    c = chip(14, 'x.pdf', 'application/pdf', 5000); var fresh = look(); P.journalGetsPaint(); var at = look(); c.click();
    ok('FT-get-drawn-anew', fresh === '- - - 4.9 KB -' && at === 'true loading - 4.9 KB Cancel' && ASK.length === 1, [fresh, at, ASK.length].join(' / '));
    stop().focus(); held[0](file()); await until(function () { return !c.getAttribute('aria-busy'); });
    ok('FT-get-ends-everywhere', look() === '- - - 4.9 KB -' && look(c1) === '- - - 4.9 KB -' && T.clicks.length === 1 && document.activeElement === c, [look(), look(c1), T.clicks.length].join(' / '));
    // ...a chip nobody told of: looked for while the download runs
    reset(); c = chip(14, 'x.pdf', 'application/pdf', 5000); c.click(); await cancel(); c = chip(14, 'x.pdf', 'application/pdf', 5000); await cancel(); at = look(); held[0](file()); await until(function () { return !c.getAttribute('aria-busy'); });
    ok('FT-get-found-by-itself', at === 'true loading - 4.9 KB Cancel' && look() === '- - - 4.9 KB -', at + ' / ' + look());
    // two at a time; one file shown twice
    reset(); CHIPS.innerHTML = '<p>' + html(15, 'a.pdf', 5000) + '</p><p>' + html(16, 'b.pdf', 5000) + '</p><p>' + html(16, 'b.pdf', 5000) + '</p>';
    var a = CHIPS.querySelectorAll('.journal-attach-chip'); a[0].click(); a[1].click(); a[2].click(); await until(function () { return a.length === 3 && !!stop(a[0]) && !!stop(a[1]) && !!stop(a[2]); });
    var both = [look(a[0]), look(a[1]), look(a[2])].join(); stop(a[2]).click(); await wait(50); var left = [look(a[0]), look(a[1]), look(a[2])].join(); held[0](file()); await until(function () { return !a[0].getAttribute('aria-busy'); });
    ok('FT-stop-one-of-two', ASK.length === 2 && both === 'true loading - 4.9 KB Cancel,true loading - 4.9 KB Cancel,true loading - 4.9 KB Cancel' && left === 'true loading - 4.9 KB Cancel,- - - 4.9 KB -,- - - 4.9 KB -'
        && look(a[0]) === '- - - 4.9 KB -' && T.clicks.join() === 'a.pdf' && !T.said.length, [ASK.length, both, left, T.clicks, T.said].join(' / '));
    // cancelled while it is looked at (its checksum): not saved after all
    var dig = crypto.subtle.digest, go = null, sha = Array.prototype.map.call(new Uint8Array(await dig.call(crypto.subtle, 'SHA-256', new TextEncoder().encode('xyz'))), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    for (var off of [false, true]) {
        reset(); go = null; GIVE = hold; crypto.subtle.digest = function (k, d) { return d.byteLength !== 3 ? dig.call(crypto.subtle, k, d) : new Promise(function (r) { go = r; }).then(function () { return dig.call(crypto.subtle, k, d); }); };
        CHIPS.innerHTML = html(17, 'sum.pdf', 3, sha); c = CHIPS.firstChild; c.click(); await cancel(); held[0](new Response(new Blob(['xyz']), { status: 200, headers: { 'X-Penumbra-Sha256': sha } })); await until(function () { return !!go; });
        if (off) { stop().click(); await wait(50); }
        go(); await wait(60); await until(function () { return !c.getAttribute('aria-busy'); }); await wait(60); crypto.subtle.digest = dig;
        ok('FT-stop-as-it-is-checked-' + (off ? 'off' : 'on'), T.clicks.length === (off ? 0 : 1) && look() === '- - - 3 B -' && !T.said.length, [T.clicks.length, look(), T.said].join(' / '));
    }
    // a browser that cannot cancel: none offered, the file comes
    var AC = window.AbortController; window.AbortController = undefined; reset(); GIVE = hold; c = chip(18, 'old.pdf', 'application/pdf', 5000); c.click(); await wait(2600); at = look(); held[0](file()); await until(function () { return !c.getAttribute('aria-busy'); }); window.AbortController = AC;
    ok('FT-stop-not-offered', at === 'true loading - 4.9 KB -' && T.clicks.length === 1, at + ' / ' + T.clicks.length);
    // a failure is still said, and takes Cancel with it; its look: small, on one line, beside the chip
    reset(); c = chip(19, 'gone.pdf', 'application/pdf', 5000); c.click(); await cancel(); var r = stop().getBoundingClientRect(), rc = c.getBoundingClientRect(), mid = Math.abs((r.top + r.bottom) / 2 - (rc.top + rc.bottom) / 2);
    ok('FT-stop-look', r.left >= rc.right + 3 && r.left <= rc.right + 9 && r.height >= 16 && r.height <= 24 && mid <= 2, JSON.stringify([r.left - rc.right, r.height, mid]));
    held[0](new Response('{"message":"Not there."}', { status: 404, headers: { 'Content-Type': 'application/json' } })); await until(function () { return !c.getAttribute('aria-busy'); });
    ok('FT-get-fails', T.said.join() === 'FILE NOT OPENED: Not there.' && look() === '- - - 4.9 KB -', T.said + ' / ' + look());
    GIVE = null; CHIPS.innerHTML = '';
}
// </stops.js>
function finish() {
    clearInterval(HB);
    document.getElementById('out').textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
window.addEventListener('error', function (e) { if (e.message) ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
(async function () {
    for (var part of [sending, chips, stops, preview, picking, signIn, helpers]) {
        if (window._PART && window._PART !== part.name) continue;   // (client_big.py --part)
        try { await part(); } catch (e) { ok('E-' + part.name, false, e && (e.stack || e.message)); }
    }
})().then(finish);
