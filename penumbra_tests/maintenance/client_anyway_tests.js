// (2026-12-23, fsweep) "Run anyway": see client_anyway.py
var OUT = [], NPASS = 0, NFAIL = 0, SENT = [], ANSWER = null, SWAPS = 0;
function ok(id, cond, detail) { if (cond) NPASS++; else NFAIL++; OUT.push((cond ? 'PASS ' : 'FAIL ') + id + (detail !== undefined ? '  ' + String(detail).replace(/\s+/g, ' ').slice(0, 300) : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
window.fetch = function (url, o) {
    SENT.push({ url: url, body: o.body, method: o.method });
    return new Promise(function (res) { setTimeout(function () { var a = ANSWER || { ok: true, j: { ok: true, did: /do=(\w+)/.exec(o.body)[1] } }; res({ ok: a.ok, json: function () { return Promise.resolve(a.j); } }); }, 30); });
};
var LATEST = null;
window.pnbHubRefresh = function () { SWAPS++; if (LATEST) document.getElementById('rows').innerHTML = LATEST; };
function rows(h) { document.getElementById('rows').innerHTML = h; SENT = []; SAID = []; ANSWER = null; LATEST = null; SWAPS = 0; if (document.activeElement) document.activeElement.blur(); }
function btn(act, job) { return document.querySelector('.pnb-job-btn[data-job-act="' + act + '"][data-job="' + (job || 'files_purge') + '"]'); }
var Q = 'Sure? Press again', L = 'Run anyway';
function press(b, n) { b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: n })); }   // the n-th click of one gesture
function key(b, k, again) { var e = new KeyboardEvent('keydown', { key: k, repeat: again, bubbles: true, cancelable: true }); b.dispatchEvent(e); return e.defaultPrevented; }   // was the browser's own click for it stopped?
async function run() {
    var b = btn('request_force'), n = b && b.closest('.pnb-job-note'), row = document.querySelector('.pnb-row[data-job="files_purge"]');
    ok('FS-any-where', !!n && n.previousElementSibling === row && document.querySelectorAll('[data-job-act="request_force"]').length === 1 && b.textContent === L, n && n.textContent);
    // under its words at the left, however wide the page is and wherever the last line of the words ends
    var rb = b.getBoundingClientRect(), rt = document.createRange(), box = document.getElementById('rows'), off = []; rt.selectNodeContents(n.querySelector('strong').nextSibling);
    for (var wd = 1140; wd >= 760; wd -= 38) {
        box.style.width = wd + 'px'; var rs = rt.getClientRects(), last = rs[rs.length - 1], r1 = b.getBoundingClientRect();
        if (r1.top < last.bottom - 1 || Math.abs(r1.left - n.querySelector('strong').getBoundingClientRect().left) >= 2) off.push(wd + ': ' + [r1.left, r1.top, last.bottom].map(Math.round).join('/'));
    }
    box.style.width = '';
    ok('FS-any-under-its-words', !off.length, off.join(' '));
    var kb = row.querySelector('.k .pnb-job-btn').getBoundingClientRect(), kc = row.querySelector('.k').getBoundingClientRect();
    ok('FS-any-buttons-fit', kb.left >= kc.left - 1, 'the row\'s own buttons fit in their column: ' + kb.left + ' ' + kc.left);
    // the first press asks, and stays where it was
    var left = rb.left; b.click();
    ok('FS-any-asks', b.textContent === Q && !SENT.length && document.activeElement === b && SAID.join() === Q + ' to run it anyway' && Math.abs(b.getBoundingClientRect().left - left) < 1, SAID.join());
    // the second half of a double click, and a key held down, are no answer: they belong to the first press
    press(b, 2); await wait(120); press(b, 1); await wait(300); press(b, 2); await wait(700); press(b, 2);   // the last one a slow double click
    var first = key(b, 'Enter', false), held = key(b, 'Enter', true), other = key(btn('request'), 'Enter', true);
    ok('FS-any-double-click', b.textContent === Q && !SENT.length, b.textContent + ' ' + JSON.stringify(SENT));
    ok('FS-any-key-held', held && !first && !other, [first, held, other].join(' '));
    // ... nor is a hurried series of presses: each one passed over starts the wait again
    await wait(400); press(b, 1); await wait(400); press(b, 1); await wait(400); press(b, 1);
    ok('FS-any-hurried', b.textContent === Q && !SENT.length, b.textContent + ' ' + JSON.stringify(SENT));
    await wait(700);
    // the second press sends, once, and says which stop it answers
    b.click(); b.click(); b.click();
    ok('FS-any-sends-once', SENT.length === 1 && SENT[0].method === 'POST' && /^\d{4}-\d\d-\d\d 03:15:09$/.test(b.getAttribute('data-at')) && SENT[0].body === 'action=job&job=files_purge&do=request_force&at=' + encodeURIComponent(b.getAttribute('data-at')).replace(/%20/g, '+') && b.textContent === L && row.querySelector('.pnb-job-btn').getAttribute('aria-disabled') === 'true', JSON.stringify(SENT));
    LATEST = WAITS; await wait(100);
    ok('FS-any-says', b.textContent === 'runs anyway on the next cycle' && /: runs anyway on the next cycle$/.test(SAID[SAID.length - 1]) && /^Journal files deleted over 30 days ago/.test(SAID[SAID.length - 1]), SAID[SAID.length - 1]);
    ok('FS-any-focus-goes-on', document.activeElement === btn('request'), document.activeElement.textContent);   // the row's first button: Withdraw once the row is drawn again, never Pause
    await wait(1000);
    ok('FS-any-drawn-again', SWAPS === 1 && !btn('request_force') && !!btn('cancel_request') && /runs anyway on the next cycle/.test(document.querySelector('.pnb-row[data-job="files_purge"] .p').textContent), document.querySelector('.pnb-row[data-job="files_purge"] .p').textContent);
    // going elsewhere takes the question back: a click, the focus, Escape - and the next press asks again
    var ways = { click: function () { document.getElementById('plain').click(); }, focus: function () { document.getElementById('other').focus(); },
        escape: function () { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }, 'another button': function () { btn('pause').focus(); } };
    for (var w in ways) {
        rows(CARD); b = btn('request_force'); b.click(); var asked = b.textContent; ways[w](); var back = b.textContent; b.click();
        ok('FS-any-back-by-' + w.replace(/ /g, '-'), asked === Q && back === L && b.textContent === Q && !SENT.length, [asked, back, b.textContent, SENT.length].join(' | '));
    }
    // Safari takes the focus off a button as it is pressed
    rows(CARD); b = btn('request_force'); b.click(); b.blur(); await wait(650); b.click();
    ok('FS-any-safari', SENT.length === 1, b.textContent);
    // Run now asks nothing, and takes back a question that stands
    rows(CARD); b = btn('request_force'); b.click(); btn('request').click();
    ok('FS-any-run-now', SENT.length === 1 && /do=request$/.test(SENT[0].body) && b.textContent === L, JSON.stringify(SENT) + b.textContent);
    // refused (the job has run since): said long enough to read, then the row as it is now
    await wait(2000);   // the refreshes the presses above asked for
    rows(CARD); ANSWER = { ok: false, j: { error: 'its last run did not stop on purpose - Run now runs it' } }; b = btn('request_force'); b.click(); await wait(650); b.click(); await wait(4500);
    var said = b.textContent; await wait(1500);
    ok('FS-any-refused', said === 'not saved: its last run did not stop on purpose - Run now runs it' && SWAPS === 1 && b.textContent === L && !b.hasAttribute('aria-disabled'), said + ' | ' + b.textContent);
}
run().catch(function (e) { ok('E-tests', false, e && e.stack || e); }).then(function () { document.getElementById('out').textContent = OUT.join('\n') + '\nTOTAL pass=' + NPASS + ' fail=' + NFAIL; });
