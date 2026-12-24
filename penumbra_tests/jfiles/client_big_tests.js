// jfbig: main.js's journalSend (a file over 25 MB sent in pieces before the note's own request) with its upload bar,
// against a fake $.ajax that plays the server's upload_start / upload_piece / upload_cancel and the note's request; then the
// chip's download in parts (_journalFetchParts) against a fake fetch that plays the attachment action's Range answers.
// Headless Edge's virtual clock (--virtual-time-budget) does not wait for a Blob read or a digest: with no timer due it
// dumps the page mid-run. A timer every 4 ms keeps it waiting (the clock runs ahead about 10 times while one is read).
var HB = setInterval(function () { }, 4);
var OUT = [], NPASS = 0, NFAIL = 0;
function ok(id, cond, detail) {
    if (cond) NPASS++; else NFAIL++;
    OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 400) : ''));
}
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function until(fn, n) {
    n = n || 20000;
    return new Promise(function (res) {
        (function go(i) { var v = false; try { v = fn(); } catch (e) { v = false; } if (v || i >= n) res(!!v); else setTimeout(function () { if (i % 100 === 99) realTime().then(function () { go(i + 1); }); else go(i + 1); }, 5); })(0);
    });
}
// (2026-12-23, fsweep) The clock here is virtual: it runs on while a checksum is worked out on another thread, so on a busy PC two "minutes" went by
// inside one piece of 4 MB, and a send that was well was called hung. Reading as many bytes of a file and their checksum take real
// time, whatever the clock says.
var PAD = new Blob([new Uint8Array(4 * 1048576 + 1)]);
function realTime() { return PAD.slice(1).arrayBuffer().then(function (ab) { return crypto.subtle.digest('SHA-256', ab); }); }
// A send or a download that never ends (a mutant's loop, a bar never drawn) fails the run here instead of hanging it: the
// fake servers then refuse every request (410), so a loop that would run on is stopped too. A loop that keeps the page busy
// holds the virtual clock (no timer comes due), so the fake servers also count: past REQ_CAP requests in one case, it hung.
var STOPPED = false, REQ_CAP = 64;
function hung(what) { ok('E-hung', false, what); STOPPED = true; }
function settle(r, what, ms) {
    var over = false;
    var dog = async function () {   // hung: its time is up, and no request came for as long as 120 readings take
        var seen = -1, quiet = 0, waited = 0;
        while (!over) {
            await wait(200); waited += 200;
            await realTime();
            var n = (SRV ? SRV.reqs.length : 0) + ((typeof FS !== 'undefined' && FS) ? FS.reqs.length : 0);
            if (n !== seen) { seen = n; quiet = 0; } else quiet++;
            if (waited >= (ms || 120000) && quiet >= 120) return 'hung';
        }
        return 'over';
    };
    return Promise.race([r.end, dog()]).then(function (v) {
        over = true;
        if (v !== 'hung') return v;
        hung(what);
        try { r.p.abort(); } catch (e) { }
        return Promise.race([r.end, wait(2000)]);
    });
}
function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
function sha(x) {
    var ab = (x && typeof x.arrayBuffer === 'function') ? x.arrayBuffer() : Promise.resolve(x);
    return ab.then(function (a) { return crypto.subtle.digest('SHA-256', a); }).then(hex);
}
var MB = 1048576, PIECE = 4 * MB, PART = 8 * MB;
function mkbytes(n) { var u = new Uint8Array(n); for (var i = 0; i < n; i += 65536) crypto.getRandomValues(u.subarray(i, Math.min(n, i + 65536))); return u; }
function mkfile(n, name) { return new File([mkbytes(n)], name || 'big.pdf', { type: 'application/octet-stream' }); }
var BIG = mkfile(26 * MB + 5), BIGSHA = '';
var NP = Math.ceil(BIG.size / PIECE);   // 7

// ---- the fake server: $.ajax
var SRV;
function srvReset() { SRV = { ups: {}, reqs: [], cancels: [], fault: null, n: 0, whole: null }; }
function actionOf(o) {
    if (o.data instanceof FormData) return String(o.data.get('action') || '');
    try { return String(JSON.parse(o.data).action || ''); } catch (e) { return ''; }
}
function answerJ(status, json, more) { return $.extend({ status: status, json: json }, more || {}); }
function serve(rq) {
    if (!STOPPED && SRV.reqs.length > REQ_CAP) hung('a send: ' + SRV.reqs.length + ' requests');
    if (STOPPED) return answerJ(410, { status: 'error', message: 'stopped' });
    var f = SRV.fault ? SRV.fault(rq) : null;
    if (f) return f;
    var o = rq.o, k = rq.kind;
    if (k === 'upload_start') {
        var b = JSON.parse(o.data), tok = (++SRV.n).toString(16);
        while (tok.length < 32) tok = 'a' + tok;
        SRV.ups[tok] = { size: b.size, name: b.name, report: b.report_id, next: 0, pieces: Math.ceil(b.size / (SRV.pieceBytes || PIECE)), got: [] };
        return answerJ(200, { status: 'success', token: tok, piece_bytes: SRV.pieceBytes || PIECE, pieces: SRV.piecesSaid || SRV.ups[tok].pieces, max_bytes: 100 * MB });
    }
    if (k === 'upload_piece') {
        var fd = o.data, u = SRV.ups[fd.get('token')], i = +fd.get('index'), pc = fd.get('piece');
        if (!u) return answerJ(404, { status: 'error', code: 'gone', message: 'gone' });
        if (i < u.next) return answerJ(200, { status: 'success', next: u.next, again: 1 });
        if (i !== u.next) return answerJ(409, { status: 'error', code: 'order', message: 'out of order' });
        if (rq.xhrObj && rq.xhrObj.upload) rq.xhrObj.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: Math.floor(pc.size / 2), total: pc.size }));
        return sha(pc).then(function (h) {
            if (h !== fd.get('sha256')) return answerJ(422, { status: 'error', code: 'damaged', message: 'damaged' });
            u.got[i] = pc; u.next = i + 1;
            return answerJ(200, { status: 'success', next: u.next, done: u.next === u.pieces ? 1 : 0 });
        });
    }
    if (k === 'upload_cancel') {
        var c = JSON.parse(o.data);
        SRV.cancels.push({ tok: c.token, global: rq.global });
        delete SRV.ups[c.token];
        return answerJ(200, { status: 'success' });
    }
    // the note's own request: a file sent in pieces, or one sent whole
    var fd2 = o.data;
    if (!(fd2 instanceof FormData)) return answerJ(200, { status: 'success', plain: 1 });
    var t2 = fd2.get('attach_upload');
    if (t2 === null) return answerJ(200, { status: 'success', whole: 1 });
    var u2 = SRV.ups[t2];
    if (!u2 || u2.next !== u2.pieces) return answerJ(404, { status: 'error', code: 'upload', message: 'not there' });
    delete SRV.ups[t2];
    var whole = new Blob(u2.got);
    return sha(whole).then(function (h) { SRV.whole = { sha: h, size: whole.size }; return answerJ(200, { status: 'success', note: { ID: 77 } }); });
}
$.ajax = function (o) {
    var d = $.Deferred(), H = {};
    var rq = { o: o, kind: actionOf(o), aborted: false, global: o.global !== false, t: Date.now(), xhrObj: null };
    var x = { readyState: 1, status: 0, statusText: '', responseText: '', responseJSON: undefined,
        getResponseHeader: function (h) { return Object.prototype.hasOwnProperty.call(H, String(h).toLowerCase()) ? H[String(h).toLowerCase()] : null; },
        getAllResponseHeaders: function () { return ''; },
        abort: function () {
            if (d.state() !== 'pending') return;
            rq.abortCalled = true;
            if (SRV.lateAbort && SRV.lateAbort(rq)) return;   // the answer already on its way: the abort comes too late to stop it
            rq.aborted = true; x.readyState = 0; x.statusText = 'abort'; d.reject(x, 'abort', 'abort');
        } };
    d.promise(x);
    rq.x = x;
    rq.bar = (document.querySelector('#upHost .pnb-upbar-text') || {}).textContent || '';   // (2026-12-23, fsweep) what the bar says as the request leaves
    SRV.reqs.push(rq);
    if (typeof o.xhr === 'function') rq.xhrObj = o.xhr();
    setTimeout(function () {
        if (rq.aborted) return;
        Promise.resolve(serve(rq)).then(function (a) {
            if (rq.aborted || a === 'hold' || d.state() !== 'pending') return;
            H = {}; Object.keys(a.headers || {}).forEach(function (h) { H[h.toLowerCase()] = a.headers[h]; });
            x.readyState = 4; x.status = a.status;
            if (a.json !== undefined) { x.responseJSON = a.json; x.responseText = JSON.stringify(a.json); }
            if (a.status >= 200 && a.status < 300 && !a.st) { x.statusText = 'OK'; d.resolve(a.json, 'success', x); }
            else { x.statusText = a.st || 'error'; d.reject(x, a.st || 'error', a.err || ''); }
        });
    }, 0);
    return x;
};
function kinds() { return SRV.reqs.map(function (r) { return r.kind + (r.kind === 'upload_piece' ? ':' + r.o.data.get('index') : ''); }).join(' '); }
function pieceReqs(i) { return SRV.reqs.filter(function (r) { return r.kind === 'upload_piece' && (i === undefined || +r.o.data.get('index') === i); }); }
function lastFinal() { var f = SRV.reqs.filter(function (r) { return r.kind === 'add' || r.kind === 'file_version'; }); return f.length ? f[f.length - 1] : null; }
function gaps(rs) { var g = []; for (var i = 1; i < rs.length; i++) g.push(rs[i].t - rs[i - 1].t); return g; }

// one send: the caller's opts as the note box makes them, its upload bar, what the bar said along the way
function mkopts(file, action, more) {
    var fd = new FormData();
    fd.append('action', action || 'add'); fd.append('report_id', 'rpt1'); fd.append('note_text', 'see the file');
    if (file instanceof Blob) fd.append('attachment', file, file.name || 'big.pdf');
    return $.extend({ url: 'manage_journal.php', method: 'POST', data: fd, processData: false, contentType: false, dataType: 'json' }, more || {});
}
var HOST = document.getElementById('upHost');
function go(file, opts, noBar) {
    var up = noBar ? null : window.Penumbra.fileUploadProgress(HOST, file, '', null);
    var r = { up: up, texts: [], state: 'pending', args: null, file: file, opts: opts };
    var mo = new MutationObserver(function () { var t = HOST.querySelector('.pnb-upbar-text'); if (t && r.texts[r.texts.length - 1] !== t.textContent) r.texts.push(t.textContent); });
    mo.observe(HOST, { subtree: true, childList: true, characterData: true });
    r.p = window.Penumbra.journalSend(opts, file, up);
    r.end = new Promise(function (res) {
        r.p.done(function () { r.state = 'resolved'; r.args = Array.prototype.slice.call(arguments); res(); })
           .fail(function () { r.state = 'rejected'; r.args = Array.prototype.slice.call(arguments); res(); });
    }).then(function () { return wait(5); }).then(function () {
        mo.disconnect();
        var c = HOST.querySelector('.pnb-upbar-cancel'); r.cancelHidden = c ? c.hidden : null;
        if (up) up.done();
        return r;
    });
    return r;
}
function msgOf(r) { var x = r.args && r.args[0]; return x && x.responseJSON ? String(x.responseJSON.message || '') : ''; }

async function runSend() {
    BIGSHA = await sha(BIG);
    var r, f;
    // J1: 25 MB or less: one request, as before - its own bar's xhr, the bar bound to it
    srvReset();
    var small = mkfile(MB, 'small.pdf'), so = mkopts(small);
    r = go(small, so); await settle(r, 'J1');
    ok('J-small-one-request', SRV.reqs.length === 1 && SRV.reqs[0].kind === 'add' && so.xhr === r.up.xhr && r.state === 'resolved' && r.args[0].whole === 1
        && so.data.get('attachment') instanceof Blob && so.data.get('attach_upload') === null, kinds());
    // ...its Cancel stops that request (the bar holds it, as it holds a large file's)
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'add') return 'hold'; return null; };
    var small2 = mkfile(MB, 'small2.pdf');
    r = go(small2, mkopts(small2));
    await until(function () { return SRV.reqs.length === 1 && !!HOST.querySelector('.pnb-upbar-cancel'); }, 400);   // a small file's bar shows after 400 ms
    var bs = HOST.querySelector('.pnb-upbar-cancel');
    if (bs) bs.click();
    await wait(20);
    var heldS = SRV.reqs[0], stoppedS = !!(heldS && heldS.aborted);
    if (!stoppedS) { try { r.p.abort(); } catch (e) { } }
    await settle(r, 'J1b');
    ok('J-small-cancel', !!bs && stoppedS && r.state === 'rejected' && r.args[1] === 'abort' && SRV.reqs.length === 1, (bs ? 'bar' : 'no bar') + ' ' + stoppedS);
    // J2: a request with no FormData (a note with no file): one request, whatever the size it is told
    srvReset();
    r = go({ size: 30 * MB, name: 'x.bin', slice: function () { return new Blob(['x']); } }, { url: 'manage_journal.php', method: 'POST', data: JSON.stringify({ action: 'add' }) }, true); await settle(r, 'J2');
    ok('J-no-formdata-one-request', SRV.reqs.length === 1 && r.state === 'resolved' && r.args[0].plain === 1, kinds());

    // J3: over 25 MB: begun, each piece in turn with its checksum, then the note's own request naming the upload
    srvReset();
    var o3 = mkopts(BIG); o3.xhr = function () { return null; };   // a caller's own xhr: not on the note's request (the bar's pieces carry the progress)
    r = go(BIG, o3); await settle(r, 'J3');
    var st = SRV.reqs[0], sb = st ? JSON.parse(st.o.data) : {};
    ok('J-big-order', kinds() === 'upload_start ' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return 'upload_piece:' + i; }).join(' ') + ' add' && NP === 7, kinds());
    ok('J-big-start', st && st.global === false && st.o.timeout === 60000 && st.o.contentType === 'application/json' && sb.report_id === 'rpt1' && sb.name === 'big.pdf' && sb.size === BIG.size && sb.note === 'open', JSON.stringify(sb));
    var pr = pieceReqs(), pOk = pr.length === NP;
    pr.forEach(function (q, i) {
        var fd = q.o.data;
        if (q.global !== false || q.o.timeout !== 150000 || q.o.processData !== false || q.o.contentType !== false || fd.get('token') !== SRV.reqs[1].o.data.get('token')
            || +fd.get('index') !== i || !/^[0-9a-f]{64}$/.test(fd.get('sha256')) || fd.get('piece').size !== Math.min(PIECE, BIG.size - i * PIECE)) pOk = false;
    });
    ok('J-big-pieces', pOk, pr.length);
    var fin = lastFinal(), ffd = fin ? fin.o.data : null;
    ok('J-big-final', fin && ffd.get('attachment') === null && /^[0-9a-f]{32}$/.test(ffd.get('attach_upload') || '') && ffd.get('note_text') === 'see the file'
        && ffd.get('report_id') === 'rpt1' && !('xhr' in fin.o) && fin.xhrObj === null, fin ? JSON.stringify(Object.keys(fin.o)) : 'none');
    ok('J-big-whole', SRV.whole && SRV.whole.sha === BIGSHA && SRV.whole.size === BIG.size && r.state === 'resolved' && r.args[0].note.ID === 77 && !SRV.cancels.length,
        JSON.stringify(SRV.whole) + ' ' + r.state);
    var pcts = r.texts.map(function (t) { var m = /^Sending big\.pdf: .* \((\d+)%\)$/.exec(t); return m ? +m[1] : null; }).filter(function (v) { return v !== null; });
    var mono = pcts.every(function (v, i) { return i === 0 || v >= pcts[i - 1]; });
    var lastHalf = Math.floor((6 * PIECE + Math.floor((BIG.size - 6 * PIECE) / 2)) / BIG.size * 100);   // 96
    ok('J-big-bar', pcts.length >= NP && mono && pcts.some(function (v) { return v > 40 && v < 60; }) && pcts[0] === 0 && pcts[pcts.length - 1] === lastHalf && lastHalf === 96 && /^Checking and saving big\.pdf/.test(r.texts[r.texts.length - 1]) && r.cancelHidden === true,
        JSON.stringify(pcts) + ' | ' + r.texts.slice(-2).join(' | '));

    // J4: a piece's connection dropped: sent again a second on, the bar says so, then goes on
    srvReset(); var once4 = 0;
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 2 && !once4++) return answerJ(0, undefined, { st: 'error' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    var p2 = pieceReqs(2);
    ok('J-retry-dropped', r.state === 'resolved' && p2.length === 2 && pieceReqs().length === NP + 1 && SRV.whole.sha === BIGSHA && gaps(p2)[0] >= 900
        && r.texts.some(function (t) { return /the connection was lost: sending it again \(1 of 3\)/.test(t); })
        && r.texts.some(function (t, i) { return i > r.texts.findIndex(function (u) { return /sending it again/.test(u); }) && /^Sending big\.pdf: [^·]*\(\d+%\)$/.test(t); }), kinds() + ' ' + gaps(p2));
    // (2026-12-23, fsweep) ...said while it waits, not only once the piece is on its way again; gone before the next piece
    ok('FS-retry-said-at-once', p2.length === 2 && /the connection was lost: sending it again \(1 of 3\)/.test(p2[1].bar) && pieceReqs(3).length === 1 && !/again/.test(pieceReqs(3)[0].bar) && /^Sending big\.pdf/.test(pieceReqs(3)[0].bar),
        p2.map(function (q) { return q.bar; }).join(' | ') + ' || ' + pieceReqs(3).map(function (q) { return q.bar; }).join(' | '));
    // J5: a piece arrived damaged twice: sent again, 1 then 2 seconds on
    srvReset(); var n5 = 0;
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 1 && n5++ < 2) return answerJ(422, { status: 'error', code: 'damaged', message: 'A piece of the file arrived damaged.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    var p1 = pieceReqs(1), g5 = gaps(p1);
    ok('J-retry-damaged', r.state === 'resolved' && p1.length === 3 && g5[0] >= 900 && g5[1] >= 1900 && SRV.whole.sha === BIGSHA
        && r.texts.some(function (t) { return /a piece arrived damaged: sending it again \(2 of 3\)/.test(t); }), kinds() + ' ' + g5);
    // J6: a piece's request timed out: sent again
    srvReset(); var n6 = 0;
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 0 && !n6++) return answerJ(0, undefined, { st: 'timeout' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-retry-timeout', r.state === 'resolved' && pieceReqs(0).length === 2, kinds());
    // ...a 500, 502, 503, 504, 408 and a garbled answer each sent again; a 409 not
    var bad = [];
    for (var sc of [500, 502, 503, 504, 408, 'parsererror']) {
        srvReset(); var nn = 0;
        SRV.fault = (function (code) { return function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 1 && !nn++) return code === 'parsererror' ? answerJ(200, undefined, { st: 'parsererror' }) : answerJ(code, { status: 'error', message: 'busy' }); return null; }; })(sc);
        r = go(BIG, mkopts(BIG), true); await settle(r, 'a send');
        if (r.state !== 'resolved' || pieceReqs(1).length !== 2) bad.push(sc + ':' + r.state + ':' + pieceReqs(1).length);
    }
    ok('J-retry-codes', !bad.length, bad.join(' '));
    // J7: dropped 4 times: given up - the words, a refusal callers read, the upload dropped (as any request: a dropped
    // connection may be a sign-in that expired, which the page-wide net then says)
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 1) return answerJ(0, undefined, { st: 'error' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    var p7 = pieceReqs(1), g7 = gaps(p7), x7 = r.args && r.args[0];
    ok('J-gives-up', r.state === 'rejected' && p7.length === 4 && g7[0] >= 900 && g7[1] >= 1900 && g7[2] >= 3900 && x7.status === 0 && x7.responseJSON.code === 'upload'
        && /^The file did not get through: the connection was lost, and 3 more tries/.test(msgOf(r)) && r.args[1] === 'error' && !lastFinal(), kinds() + ' ' + g7 + ' ' + msgOf(r));
    ok('J-gives-up-dropped', SRV.cancels.length === 1 && SRV.cancels[0].tok === SRV.reqs[1].o.data.get('token') && SRV.cancels[0].global === true, JSON.stringify(SRV.cancels));
    // J8: a piece refused (409): not sent again - the server's words, the upload dropped quietly
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 0) return answerJ(409, { status: 'error', code: 'order', message: 'The pieces of the file came out of order. Nothing was saved: send it again.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-refused-piece', r.state === 'rejected' && pieceReqs().length === 1 && msgOf(r) === 'The pieces of the file came out of order. Nothing was saved: send it again.'
        && SRV.cancels.length === 1 && SRV.cancels[0].global === false, kinds() + ' ' + msgOf(r) + ' ' + JSON.stringify(SRV.cancels));
    // J9: the sign-in expired on the way: said once, nothing sent again
    srvReset(); var e9 = T.expired;
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 1) return answerJ(403, { status: 'error', message: 'expired' }, { headers: { 'X-Penumbra-Auth': 'expired' } }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-expired', r.state === 'rejected' && T.expired === e9 + 1 && pieceReqs(1).length === 1 && msgOf(r) === 'Your sign-in has expired, so the file was not sent: sign in again, then send it again.'
        && SRV.cancels.length === 1 && SRV.cancels[0].global === false, kinds() + ' ' + msgOf(r));
    // J10: upload_start's connection dropped twice: begun on the third try
    srvReset(); var n10 = 0;
    SRV.fault = function (q) { if (q.kind === 'upload_start' && n10++ < 2) return answerJ(0, undefined, { st: 'error' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    var s10 = SRV.reqs.filter(function (q) { return q.kind === 'upload_start'; });
    ok('J-start-retry', r.state === 'resolved' && s10.length === 3 && gaps(s10)[0] >= 900 && gaps(s10)[1] >= 1900 && SRV.whole.sha === BIGSHA
        && r.texts.some(function (t) { return /the connection was lost: trying again \(2 of 3\)/.test(t); }), kinds());
    // J11: upload_start refused: its words, nothing to drop
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_start') return answerJ(429, { status: 'error', code: 'busy', message: 'You are sending 3 large files already.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-start-refused', r.state === 'rejected' && SRV.reqs.length === 1 && msgOf(r) === 'You are sending 3 large files already.' && !SRV.cancels.length, kinds());
    // (2026-12-23, fsweep) whose file it is goes with the start - a note everyone sees, a private one (a reply in a private thread is one), a version -
    // so that a report that takes no more notes says so before the first byte
    var full = [], FULL = 'This report has reached the maximum of 1000 journal notes. Delete old notes first.', k11 = [['add', {}], ['add', { 'private': '1' }], ['add', { parent_id: '7', expect_private: '1' }], ['add', { parent_id: '7', expect_private: '0' }], ['file_version', { note_id: '7' }]];
    for (var i11 = 0; i11 < k11.length; i11++) {
        srvReset();
        SRV.fault = function (q) { if (q.kind === 'upload_start') return answerJ(400, { status: 'error', code: 'cap', message: FULL }); return null; };
        var o11 = mkopts(BIG, k11[i11][0]); Object.keys(k11[i11][1]).forEach(function (k) { o11.data.append(k, k11[i11][1][k]); });
        r = go(BIG, o11); await settle(r, 'a full report ' + i11);
        full.push([JSON.parse(SRV.reqs[0].o.data).note, r.state, SRV.reqs.length, msgOf(r) === FULL].join(' '));
    }
    ok('FS-start-whose-file', full.join('|') === 'open rejected 1 true|private rejected 1 true|private rejected 1 true|open rejected 1 true| rejected 1 true', full.join('|'));
    srvReset(); var e12 = T.expired;
    SRV.fault = function (q) { if (q.kind === 'upload_start') return answerJ(403, { status: 'error' }, { headers: { 'X-Penumbra-Auth': 'expired' } }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-start-expired', r.state === 'rejected' && T.expired === e12 + 1 && SRV.reqs.length === 1 && !SRV.cancels.length, kinds());
    // J12b: upload_start's answer is not a token of ours: nothing sent, nothing to drop
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_start') return answerJ(200, { status: 'success', token: '../x', piece_bytes: PIECE, pieces: NP }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'J12b');
    ok('J-start-bad-token', r.state === 'rejected' && SRV.reqs.length === 1 && !SRV.cancels.length && /^The server did not begin taking the file, so nothing was saved/.test(msgOf(r)), kinds() + ' ' + msgOf(r));
    // J12c: Cancel while upload_start is to be tried again: it is not
    srvReset(); var n12c = 0;
    SRV.fault = function (q) { if (q.kind === 'upload_start' && !n12c++) return answerJ(0, undefined, { st: 'error' }); return null; };
    r = go(BIG, mkopts(BIG));
    // (fsweep) looked for every 5 ms: until()'s pause for real time could run past the second before the next try
    for (var w12 = 0; w12 < 400000 && !(n12c === 1 && SRV.reqs[0] && SRV.reqs[0].x.readyState === 4); w12++) await wait(5);
    var b12 = HOST.querySelector('.pnb-upbar-cancel');
    if (b12) b12.click(); else { try { r.p.abort(); } catch (e) { } }
    await settle(r, 'J12c');
    await wait(1500);
    ok('J-cancel-before-retry', !!b12 && r.state === 'rejected' && r.args[1] === 'abort' && SRV.reqs.length === 1 && !SRV.cancels.length, kinds());
    // J12d: upload_start's answer in as Cancel goes (its abort too late to stop it): the upload it began is dropped
    srvReset(); var rel12 = null;
    SRV.fault = function (q) { if (q.kind === 'upload_start') return new Promise(function (res) { rel12 = function () { res(null); }; }).then(function () { SRV.fault = null; return serve(q); }); return null; };
    SRV.lateAbort = function (q) { return q.kind === 'upload_start'; };
    r = go(BIG, mkopts(BIG));
    await until(function () { return !!rel12; });
    var b12d = HOST.querySelector('.pnb-upbar-cancel');
    if (b12d) b12d.click(); else { try { r.p.abort(); } catch (e) { } }
    if (rel12) rel12();
    await settle(r, 'J12d');
    await wait(50);
    var tok12 = Object.keys(SRV.ups).concat(SRV.cancels.map(function (c) { return c.tok; }))[0] || '';
    ok('J-start-late-dropped', r.state === 'rejected' && r.args[1] === 'abort' && SRV.cancels.length === 1 && SRV.cancels[0].global === false && /^[0-9a-f]{32}$/.test(tok12)
        && !pieceReqs().length && !Object.keys(SRV.ups).length, kinds() + ' ' + JSON.stringify(SRV.cancels));
    SRV.lateAbort = null;
    // J12e: a piece answered 200 but not taken: its words, nothing more sent, the upload dropped quietly
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 2) return answerJ(200, { status: 'error', message: 'The server could not keep this piece.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'J12e');
    ok('J-piece-not-taken', r.state === 'rejected' && pieceReqs().length === 3 && msgOf(r) === 'The server could not keep this piece.' && SRV.cancels.length === 1 && SRV.cancels[0].global === false && !lastFinal(),
        kinds() + ' ' + msgOf(r));
    // J13: Cancel while a piece is on its way: that request stopped, the upload dropped quietly, an abort as $.ajax gives one
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'upload_piece' && +q.o.data.get('index') === 3) return 'hold'; return null; };
    r = go(BIG, mkopts(BIG));
    await until(function () { return pieceReqs(3).length === 1; });
    var btn = HOST.querySelector('.pnb-upbar-cancel'), before = SRV.reqs.length;
    if (btn) btn.click(); else hung('J13: no Cancel on the bar');
    await settle(r, 'J13');
    var held = pieceReqs(3)[0], after = SRV.reqs.slice(before).map(function (q) { return q.kind; });
    ok('J-cancel-stops', r.state === 'rejected' && held && held.aborted && r.args[0].statusText === 'abort' && r.args[1] === 'abort' && r.up.cancelled() === true
        && after.join(' ') === 'upload_cancel' && SRV.cancels.length === 1 && SRV.cancels[0].global === false && !lastFinal(), after.join(' ') + ' ' + (r.args && r.args[1]));
    await wait(1200);
    ok('J-cancel-nothing-after', SRV.reqs.length === before + 1, kinds());
    // J14: the note's own request refused (a piece lost on the server): its refusal as $.ajax gives it, the upload dropped
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'add') return answerJ(409, { status: 'error', code: 'upload', message: 'Not all of the file has arrived. Nothing was saved: send it again.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    var tk14 = SRV.reqs[1] ? SRV.reqs[1].o.data.get('token') : '';
    ok('J-final-refused', r.state === 'rejected' && r.args[0].status === 409 && msgOf(r) === 'Not all of the file has arrived. Nothing was saved: send it again.'
        && SRV.cancels.length === 1 && SRV.cancels[0].tok === tk14 && SRV.cancels[0].global === false, kinds() + ' ' + JSON.stringify(SRV.cancels));
    // ...answered 200 but not saved: as $.ajax gives it (a done), the upload dropped
    srvReset();
    SRV.fault = function (q) { if (q.kind === 'add') return answerJ(200, { status: 'error', message: 'Report not found.' }); return null; };
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-final-not-saved', r.state === 'resolved' && r.args[0].status === 'error' && SRV.cancels.length === 1, kinds());
    // ...saved: nothing dropped (the server drops the pieces as it takes them)
    // (J3 checked no cancel went)
    // J16: over 100 MB: refused before anything is sent
    srvReset();
    r = go({ size: 100 * MB + 1, name: 'huge.pdf', slice: function () { return new Blob(['x']); } }, mkopts(null), true); await settle(r, 'J16');
    ok('J-too-big', r.state === 'rejected' && !SRV.reqs.length && msgOf(r) === 'The file is too large (max 100 MB).' && _T.BIG === 100 * MB && _T.MAX === 25 * MB, msgOf(r));
    // J17: the server counts the pieces otherwise (an app of another build): nothing sent, the upload dropped
    srvReset(); SRV.piecesSaid = 99;
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-pieces-differ', r.state === 'rejected' && !pieceReqs().length && /counts the file's pieces differently/.test(msgOf(r)) && SRV.cancels.length === 1, kinds() + ' ' + msgOf(r));
    // J18: pieces of the size the server says
    srvReset(); SRV.pieceBytes = 8 * MB;
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    ok('J-piece-size-from-server', r.state === 'resolved' && pieceReqs().length === 4 && pieceReqs(3)[0].o.data.get('piece').size === BIG.size - 3 * 8 * MB && SRV.whole.sha === BIGSHA, kinds());
    // J19: a browser with no crypto.subtle: said, nothing sent
    srvReset();
    var desc = Object.getOwnPropertyDescriptor(Crypto.prototype, 'subtle'), hid = false;
    try { Object.defineProperty(Crypto.prototype, 'subtle', { get: function () { return undefined; }, configurable: true }); hid = !window.crypto.subtle; } catch (e) { hid = false; }
    r = go(BIG, mkopts(BIG)); await settle(r, 'a send');
    if (desc) Object.defineProperty(Crypto.prototype, 'subtle', desc);
    ok('J-no-subtle', hid && r.state === 'rejected' && !SRV.reqs.length && /cannot send a file over 25 MB/.test(msgOf(r)) && !!window.crypto.subtle, msgOf(r));
    // J20: Cancel once every piece is in: gone (the note is being saved) - the note's request is not stopped
    srvReset(); var rel = null;
    SRV.fault = function (q) { if (q.kind === 'add') return new Promise(function (res) { rel = res; }); return null; };
    r = go(BIG, mkopts(BIG));
    await until(function () { return !!lastFinal() && !!rel; });
    var b20 = HOST.querySelector('.pnb-upbar-cancel'), hid20 = b20 ? b20.hidden : null;
    if (b20) b20.click();   // hidden: a click that still reaches it stops nothing
    var fin20 = lastFinal();
    if (rel) rel(answerJ(200, { status: 'success', note: { ID: 78 } }));
    await settle(r, 'J20');
    ok('J-cancel-after-sent', hid20 === true && fin20 && !fin20.aborted && r.state === 'resolved' && r.args[0].note.ID === 78 && !SRV.cancels.length, hid20 + ' ' + r.state);
}

// ---- the fake server: fetch, for the attachment action
var FS;
function fsReset(blob, s) { FS = { file: blob, sha: s, reqs: [], fault: null, n: 0 }; }
var CD = "attachment; filename=\"Big_scan_ete.pdf\"; filename*=UTF-8''Big%20scan%20%C3%A9t%C3%A9.pdf";   // the chip says "Big scan.pdf"
function fsAnswer(q) {
    var b = FS.file, L = b.size, hd = { 'Content-Type': 'application/octet-stream', 'Content-Disposition': CD, 'X-Penumbra-Sha256': FS.sha, 'ETag': '"' + FS.sha + '"', 'Accept-Ranges': 'bytes' };
    var m = q.range && /^bytes=(\d+)-(\d*)$/.exec(q.range);
    if (!m || (q.ifRange && q.ifRange !== '"' + FS.sha + '"') || FS.noRanges) return new Response(b, { status: 200, headers: hd });
    var a = +m[1], e = m[2] === '' ? L - 1 : Math.min(+m[2], L - 1);
    if (a >= L) return new Response(JSON.stringify({ status: 'error', message: 'That part of the file is past its end.' }), { status: 416, headers: { 'Content-Type': 'application/json', 'Content-Range': 'bytes */' + L } });
    hd['Content-Range'] = 'bytes ' + a + '-' + e + '/' + L;
    return new Response(b.slice(a, e + 1), { status: 206, headers: hd });
}
window.fetch = function (href, init) {
    if (!STOPPED && FS.reqs.length > REQ_CAP) hung('a chip: ' + FS.reqs.length + ' requests');
    if (STOPPED) return Promise.resolve(new Response(JSON.stringify({ status: 'error', message: 'stopped' }), { status: 410, headers: { 'Content-Type': 'application/json' } }));
    var h = (init && init.headers) || {};
    var q = { href: href, init: init || {}, range: h['Range'] || null, ifRange: h['If-Range'] || null, t: Date.now(), i: FS.reqs.length };
    FS.reqs.push(q);
    var f = FS.fault ? FS.fault(q) : null;
    if (f) return Promise.resolve(f);
    return Promise.resolve(fsAnswer(q));
};
function partOf(q) { var m = q.range && /^bytes=(\d+)-/.exec(q.range); return m ? Math.floor(+m[1] / PART) : -1; }
function chipFor(size, sizeAttr) {
    var host = document.getElementById('chips');
    host.innerHTML = '<a class="journal-attach-chip" href="manage_journal.php?action=attachment&amp;note_id=5"' + (sizeAttr === false ? '' : ' data-size="' + size + '"') + '>'
        + '<span class="journal-attach-name">Big scan.pdf</span> <span class="journal-attach-size">' + _T.fmt(size) + '</span></a>';
    return host.firstChild;
}
async function click(chip) {
    var sz = chip.querySelector('.journal-attach-size'), texts = [];
    var mo = new MutationObserver(function () { texts.push(sz.textContent); });
    mo.observe(sz, { subtree: true, childList: true, characterData: true });
    var s0 = T.saves.length, c0 = T.clicks.length, said0 = T.said.length;
    $(chip).trigger('click');
    var ended = await until(function () { return chip.getAttribute('aria-busy') !== 'true'; }, 40000);
    if (!ended) { hung('a chip'); await until(function () { return chip.getAttribute('aria-busy') !== 'true'; }, 2000); }
    await wait(5);
    mo.disconnect();
    return { saved: T.saves.slice(s0), named: T.clicks.slice(c0), said: T.said.slice(said0), texts: texts, sizeNow: sz.textContent };
}

async function runParts() {
    var FILE = new Blob([mkbytes(26 * MB + 7)], { type: 'application/octet-stream' }), L = FILE.size, S = await sha(FILE), r, saved;
    var NPT = Math.ceil(L / PART);   // 4
    var ranges = []; for (var i = 0; i < NPT; i++) ranges.push('bytes=' + i * PART + '-' + (Math.min(L, (i + 1) * PART) - 1));
    // D1: in parts of 8 MB, each after the first naming the file (If-Range), put together and checked; the chip counts them in
    fsReset(FILE, S);
    var chip = chipFor(L), was = chip.querySelector('.journal-attach-size').textContent;
    r = await click(chip);
    saved = r.saved[0] ? await sha(r.saved[0]) : '';
    ok('D-parts-asked', FS.reqs.map(function (q) { return q.range; }).join(' ') === ranges.join(' ') && FS.reqs[0].ifRange === null
        && FS.reqs.slice(1).every(function (q) { return q.ifRange === '"' + S + '"'; }), FS.reqs.map(function (q) { return q.range + ' ' + q.ifRange; }).join(' | '));
    var i0 = FS.reqs[0].init, h0 = i0.headers || {};
    ok('D-parts-request', i0.credentials === 'same-origin' && i0.redirect === 'manual' && i0.cache === 'no-store' && h0['X-Penumbra-Csrf'] === '1' && h0['X-Requested-With'] === 'XMLHttpRequest', JSON.stringify(i0));
    ok('D-parts-saved', r.saved.length === 1 && saved === S && r.saved[0].size === L && r.named[0] === 'Big scan \u00e9t\u00e9.pdf' && !r.said.length, JSON.stringify(r.said) + ' ' + r.named);
    ok('D-parts-counted', r.texts.indexOf(_T.fmt(PART) + ' of ' + _T.fmt(L)) >= 0 && r.texts.indexOf(_T.fmt(3 * PART) + ' of ' + _T.fmt(L)) >= 0 && r.sizeNow === was, JSON.stringify(r.texts) + ' now ' + r.sizeNow);
    // D2: a part's connection dropped twice: asked for again, 1 then 2 seconds on
    fsReset(FILE, S); var n2 = 0;
    FS.fault = function (q) { if (partOf(q) === 1 && n2++ < 2) return Promise.reject(new TypeError('Failed to fetch')); return null; };
    r = await click(chipFor(L));
    var q2 = FS.reqs.filter(function (q) { return partOf(q) === 1; });
    ok('D-net-retry', r.saved.length === 1 && (await sha(r.saved[0])) === S && q2.length === 3 && gaps(q2)[0] >= 900 && gaps(q2)[1] >= 1900 && !r.said.length, FS.reqs.length + ' ' + gaps(q2) + ' ' + r.said);
    // D3: a part cut short on the way: asked for again
    fsReset(FILE, S); var n3 = 0;
    FS.fault = function (q) {
        if (partOf(q) === 2 && !n3++) { var a = fsAnswer(q); return a.blob().then(function (b) { return new Response(b.slice(0, b.size - 100), { status: 206, headers: a.headers }); }); }
        return null;
    };
    r = await click(chipFor(L));
    ok('D-cut-short', r.saved.length === 1 && (await sha(r.saved[0])) === S && FS.reqs.filter(function (q) { return partOf(q) === 2; }).length === 2 && !r.said.length, FS.reqs.length + ' ' + r.said);
    // D4: busy 4 times: given up, said, nothing saved
    fsReset(FILE, S);
    FS.fault = function (q) { if (partOf(q) === 3) return new Response('<html>busy</html>', { status: 503, headers: { 'Content-Type': 'text/html' } }); return null; };
    r = await click(chipFor(L));
    var q4 = FS.reqs.filter(function (q) { return partOf(q) === 3; }), g4 = gaps(q4);
    ok('D-busy-gives-up', !r.saved.length && q4.length === 4 && g4[0] >= 900 && g4[1] >= 1900 && g4[2] >= 3900
        && r.said.length === 1 && /The file couldn't be opened: the connection failed 4 times\. Try again in a moment\./.test(r.said[0]), q4.length + ' ' + g4 + ' ' + r.said);
    fsReset(FILE, S); var n5 = 0;
    FS.fault = function (q) { if (partOf(q) === 0 && !n5++) return new Response('', { status: 502 }); return null; };
    r = await click(chipFor(L));
    ok('D-busy-then-ok', r.saved.length === 1 && FS.reqs.length === NPT + 1 && !r.said.length, FS.reqs.length + ' ' + r.said);
    // D6: the file replaced between parts: the next part comes whole (If-Range): refused, said, not asked again
    fsReset(FILE, S); var OTHER = new Blob([mkbytes(L)]), OS = await sha(OTHER);
    FS.fault = function (q) { if (q.i === 1) { FS.file = OTHER; FS.sha = OS; } return null; };
    r = await click(chipFor(L));
    ok('D-replaced', !r.saved.length && FS.reqs.length === 2 && FS.reqs[1].ifRange === '"' + S + '"' && r.said.length === 1
        && /The file was replaced while it was coming in\. Open it again to get the new one\./.test(r.said[0]), FS.reqs.length + ' ' + r.said);
    // D7: refused with the server's words (a damaged file): said, not asked again
    fsReset(FILE, S);
    FS.fault = function () { return new Response(JSON.stringify({ status: 'error', message: 'This file is damaged: it no longer matches the SHA-256 checksum it was stored with.', damaged: 1 }), { status: 500, headers: { 'Content-Type': 'application/json' } }); };
    r = await click(chipFor(L));
    ok('D-refused', !r.saved.length && FS.reqs.length === 1 && r.said.length === 1 && /This file is damaged: it no longer matches/.test(r.said[0]), FS.reqs.length + ' ' + r.said);
    // D8: the sign-in expired between parts: the page-wide word, said, not asked again
    fsReset(FILE, S); var e8 = T.expired;
    FS.fault = function (q) { if (q.i === 1) return new Response('{}', { status: 403, headers: { 'Content-Type': 'application/json', 'X-Penumbra-Auth': 'expired' } }); return null; };
    r = await click(chipFor(L));
    ok('D-expired', !r.saved.length && FS.reqs.length === 2 && T.expired === e8 + 1 && /Your sign-in has expired: sign in again, then open the file\./.test(r.said[0] || ''), FS.reqs.length + ' ' + r.said);
    fsReset(FILE, S); var e8b = T.expired;
    FS.fault = function (q) { if (q.i === 2) return { type: 'opaqueredirect', status: 0, ok: false, headers: new Headers() }; return null; };
    r = await click(chipFor(L));
    ok('D-redirect', !r.saved.length && FS.reqs.length === 3 && T.expired === e8b + 1 && /Your sign-in has expired/.test(r.said[0] || ''), FS.reqs.length + ' ' + r.said);
    // D9: a part's bytes changed on the way (the right length): the whole is checked against the checksum - not saved
    fsReset(FILE, S);
    FS.fault = function (q) {
        if (partOf(q) === 1) { var a = fsAnswer(q); return a.arrayBuffer().then(function (ab) { var u = new Uint8Array(ab); u[12345] ^= 1; return new Response(u, { status: 206, headers: a.headers }); }); }
        return null;
    };
    r = await click(chipFor(L));
    ok('D-bytes-checked', !r.saved.length && FS.reqs.length === NPT && /The file arrived damaged \(its SHA-256 checksum does not match\), so it was not saved\. Try again\./.test(r.said[0] || ''), r.said);
    // D10: a server that gives the whole file: taken as it comes
    fsReset(FILE, S); FS.noRanges = true;
    r = await click(chipFor(L));
    ok('D-whole-answer', r.saved.length === 1 && FS.reqs.length === 1 && (await sha(r.saved[0])) === S && !r.said.length, FS.reqs.length + ' ' + r.said);
    // D11: 25 MB or less, or a chip that does not say its size: one request, no parts
    var SMALL = new Blob([mkbytes(3 * MB)]), SS = await sha(SMALL);
    fsReset(SMALL, SS);
    r = await click(chipFor(SMALL.size));
    ok('D-small-whole', r.saved.length === 1 && FS.reqs.length === 1 && FS.reqs[0].range === null && (await sha(r.saved[0])) === SS, FS.reqs.length + ' ' + FS.reqs[0].range);
    fsReset(FILE, S);
    r = await click(chipFor(L, false));
    ok('D-no-size-whole', r.saved.length === 1 && FS.reqs.length === 1 && FS.reqs[0].range === null, FS.reqs.length);
    // D12: a part other than the one asked for: refused, said
    fsReset(FILE, S);
    FS.fault = function (q) { if (q.i === 1) { var a = fsAnswer(q); var h = new Headers(a.headers); h.set('Content-Range', 'bytes 0-' + (PART - 1) + '/' + L); return new Response(a.body, { status: 206, headers: h }); } return null; };
    r = await click(chipFor(L));
    ok('D-range-not-asked', !r.saved.length && FS.reqs.length === 2 && /The file didn't come in as asked\. Try again in a moment\./.test(r.said[0] || ''), FS.reqs.length + ' ' + r.said);
    // D13: a later part of a file of another size: replaced
    fsReset(FILE, S);
    FS.fault = function (q) { if (q.i === 2) { var a = fsAnswer(q); var h = new Headers(a.headers); h.set('Content-Range', 'bytes ' + 2 * PART + '-' + (3 * PART - 1) + '/' + (L + 1)); return new Response(a.body, { status: 206, headers: h }); } return null; };
    r = await click(chipFor(L));
    ok('D-total-changed', !r.saved.length && FS.reqs.length === 3 && /The file was replaced while it was coming in/.test(r.said[0] || ''), FS.reqs.length + ' ' + r.said);
    // D14: 416 (past its end: a file cut down meanwhile): its words, not asked again
    fsReset(FILE, S);
    FS.fault = function (q) { if (q.i === 3) return new Response(JSON.stringify({ status: 'error', message: 'That part of the file is past its end.' }), { status: 416, headers: { 'Content-Type': 'application/json', 'Content-Range': 'bytes */' + L } }); return null; };
    r = await click(chipFor(L));
    ok('D-416', !r.saved.length && FS.reqs.length === 4 && r.said[0] === 'FILE NOT OPENED: That part of the file is past its end.', FS.reqs.length + ' ' + r.said);
    // D15: the first part's own size ends it - a file of one part over 25 MB is not asked past its end
    var ONE = new Blob([mkbytes(PART - 3)]), OS1 = await sha(ONE);
    fsReset(ONE, OS1);
    var pr = await _T.parts('manage_journal.php?action=attachment&note_id=6', 26 * MB, function () { return 'x'; }, null).then(function (resp) { return resp.blob(); });
    ok('D-ends-at-its-size', FS.reqs.length === 1 && FS.reqs[0].range === 'bytes=0-' + (PART - 1) && (await sha(pr)) === OS1, FS.reqs.map(function (q) { return q.range; }).join(' '));
}

function finish() {
    clearInterval(HB);
    var el = document.getElementById('out');
    el.textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL;
}
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
window.addEventListener('unhandledrejection', function (e) { ok('E-unhandled', false, String(e.reason && (e.reason.stack || e.reason.message) || e.reason)); });
runSend().then(runParts).catch(function (e) { ok('E-run', false, e && (e.stack || e.message)); }).then(finish);
