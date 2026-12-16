// buildlist: a report's finished email from the Email dialog to notice_email.php, and out to the people picked there. One PART per page load, as noticemail's page_tests.js.
(function () {
    'use strict';
    var S = sessionStorage, R = JSON.parse(S.getItem('T_R') || '[]'), part = +(S.getItem('T_P') || 0);
    function ok(n, c, i) { R.push({ name: n, ok: !!c, info: c ? undefined : i }); }
    function same(n, w, g) { ok(n, JSON.stringify(w) === JSON.stringify(g), g); }
    function $(s, r) { return (r || document).querySelector(s); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(f) { var end = Date.now() + 9000, v; while (Date.now() < end) { try { v = f(); } catch (e) { v = null; } if (v) { return v; } await sleep(20); } return null; }
    function btn(t, r) { return Array.prototype.filter.call((r || document).querySelectorAll('button'), function (b) { return b.textContent.trim() === t; })[0]; }
    function set(el, v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
    function next(go) { S.setItem('T_P', part + 1); S.setItem('T_R', JSON.stringify(R)); go(); }
    function pv() { return $('#nePv').contentDocument; }
    function repText() { return $('#neRep').innerText.replace(/\s+/g, ' ').trim(); }
    function sum() { return $('#neSum').innerText.replace(/\s+/g, ' ').trim(); }
    var PX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    // what main.js gives the lifted code
    var pre = '', opened = null, back = 0, live = 'https://www3.acs.ncsu.edu/sponsor_migration/penumbra/index.php?id=BUDGET&x=O\'Brien';
    async function handOver(o) {
        var env = { penumbra_vars: { currentUserKey: 'adm' }, $: function (s) { return { val: function () { return s === '#emailSubject' ? o.subject : pre; } }; },
            _pnbEmailOwnAddress: function () { return 'adm@ncsu.edu'; }, _pnbEmailAddrList: function (s) { return s.split(';').filter(Boolean); }, loadScript: function () { return Promise.resolve(); },
            stripHtml: function (t) { return t; }, getReportTitle: function () { return 'The other budget'; }, _pnbEmailRowCount: function () { return 788; }, _pnbMailLiveLink: function () { return { url: live }; },
            _pnbEmailNotes: {}, _pnbEmailBack: function () { back++; }, _pnbEmailNotesDraw: function () { } };
        var w0 = window.open;
        window.open = function (u) { opened = u; return o.blocked ? null : {}; };
        history.replaceState(null, '', '?id=' + (o.sid === undefined ? 'BUDGET' : o.sid));
        try { await new Function('env', 'with (env) { ' + window.__LIFT + ' return _pnbEmailHandOver(env.html, env.files, env.to, env.rows); }')(Object.assign(env, { html: o.html, files: o.files, to: o.to, rows: o.rows === undefined ? 10 : o.rows })); } finally { window.open = w0; }
        return env._pnbEmailNotes.send;
    }
    var BODY = '<p>.dot first</p><table id="T"><tr><td>Jos\u00e9 $& 1,234</td></tr></table><img src="cid:c0" width="1" height="1">';
    var FILES = [{ filename: 'chart_0.png', content: PX, encoding: 'base64', cid: 'c0' }, { filename: 'budget.csv', content: btoa('A,B\n1,2\n'), encoding: 'base64' }];

    var PARTS = [
        async function () {
            pre = 'See <b>this</b>';
            var n = await handOver({ subject: 'S', html: BODY, files: FILES, to: 'adm@ncsu.edu;', blocked: true }), db = window.PenumbraHandover, a = await db.get(opened.slice(-32), 'ADM');
            ok('a tab the browser will not open: the notice has the link', n.stop && n.html.indexOf('href="' + opened + '"') > 0 && /Open the list builder/.test(n.html) && back === 1, n);
            same('HTML in the preamble stays in the body, your own address alone is no list', ['', []], [a.text, a.to]);
            same('somebody else at this computer does not get it', null, await db.get(opened.slice(-32), 'bob'));
            same('the rows in the body, of those in the report', [10, 788], [a.rows, a.all]);
            n = await handOver({ subject: 'S', html: BODY, files: FILES, to: '', rows: 900 });
            same('a pivot\'s subtotal lines are no rows', 788, (await db.get(opened.slice(-32), 'adm')).rows);
            await handOver({ subject: 'S', html: BODY, files: FILES, to: '', rows: null });
            same('a body with no table is not one with every group closed', null, (await db.get(opened.slice(-32), 'adm')).rows);
            pre = 'Figures for\n\nJune & July';
            n = await handOver({ subject: ' June budget ', html: BODY, files: FILES, to: 'jane_doe@ncsu.edu;ext@duke.edu' });
            ok('a tab that opens is said', /in the list builder, in a new tab/.test(n.html), n);
            next(function () { location.href = opened; });
        },
        async function () {
            await until(function () { return /get it/.test(sum()) && /cannot open/.test(sum()); });
            same('the form: subject, message, sender', ['June budget', 'Figures for\n\nJune & July', 'me'], [$('#neSubject').value, $('#neText').value, $('#neFrom').value]);
            ok('the report, its rows, its file (not the chart)', /^Report: The other budget \(10 of 788 rows, with budget\.csv, about 1 KB for each person\)/.test(repText()), repText());
            ok('who was in To: is the first step', document.querySelectorAll('.ne-step .pnb-pill[data-v]').length === 2 && /^2 people get it/.test(sum()), sum());
            ok('who cannot open it is counted: Jane is on the access list', /1 person on the list cannot open the report in Penumbra, and would get its data/.test(sum()), sum());
            await until(function () { return pv().querySelector('#T'); });
            ok('the preview: the card, then the report, the chart as a picture', /June budget/.test(pv().body.firstElementChild.textContent) && /Jos\u00e9 \$& 1,234/.test(pv().body.textContent) && /^data:image\/png/.test(pv().querySelector('img[width="1"]').src), pv().body.innerHTML.slice(0, 300));
            pv().querySelector('#T').setAttribute('data-mark', '1');
            set($('#neSubject'), 'July budget');
            await until(function () { return /July budget/.test(pv().body.firstElementChild.textContent); });
            ok('typing draws the card again and leaves the report', /July budget/.test(pv().body.textContent) && pv().querySelector('#T').getAttribute('data-mark') === '1' && !/June budget/.test(pv().body.textContent));
            ok('the address no longer names it', location.hash === '' && location.search === '');
            next(function () { location.reload(); });
        },
        async function () {
            await until(function () { return /cannot open/.test(sum()) && pv().querySelector('#T'); });
            ok('a reload keeps the report and the form', /^Report: The other budget/.test(repText()) && $('#neSubject').value === 'July budget', repText());
            $('#nePv').contentWindow.location.href = '/css/penumbra_people.css';
            await until(function () { return !pv().querySelector('#T'); });
            ok('a link in the report that took the preview elsewhere: the message is drawn again', await until(function () { return pv().querySelector('#T') && /July budget/.test(pv().body.textContent); }));
            btn('Remove the report').click();
            await until(function () { return !pv().querySelector('#T'); });
            ok('removed: gone from the form and the preview', $('#neRep').hidden && !/cannot open/.test(sum()), [sum()]);
            btn('Undo', $('#neTook')).click();
            await until(function () { return pv().querySelector('#T') && /cannot open/.test(sum()); });
            ok('Undo brings it back', !$('#neRep').hidden && /cannot open/.test(sum()), sum());
            btn('Send a link instead').click();
            ok('a link instead: the button has the link, the report is out', $('#neRep').hidden && $('#neLink').value === live.replace(/'/g, '%27') && $('#neLabel').value === 'Open the report', $('#neLink').value);
            btn('Undo', $('#neTook')).click();
            await until(function () { return /cannot open/.test(sum()); });
            same('...and Undo takes the button out again', '', $('#neLink').value);
            set($('#neText'), '');
            set($('#neSubject'), 'July budget \ud83d');   // half an emoji
            $('#neTest').click();
            await until(function () { return /^Test sent/.test($('#neSay').textContent); });
            ok('a test goes, with no message typed', $('#neSay').textContent === 'Test sent to adm@ncsu.edu.', $('#neSay').textContent);
            await until(function () { return !/Finding/.test(sum()) && btn('Send to 2 people\u2026'); });
            $('#neSend').click();
            ok('the question names the report and who could not open it', $('#neDlg').open && /The other budget: 10 of 788 rows, with budget\.csv/.test($('#neAsk').innerText) && /1 of 2 cannot open this report in Penumbra.*Ed Extern\./.test($('#neAsk').innerText), $('#neAsk').innerText + $('#neSay').textContent);
            btn('Send to 2 people', $('#neDlg')).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            same('sent, and out of the form', ['Sent', true, ''], [$('#neDlgH').textContent, $('#neRep').hidden, $('#neSubject').value]);
            btn('Close', $('#neDlg')).click();
            await until(function () { return $('[data-use]'); });
            $('[data-use]').click();
            await until(function () { return /was not kept/.test($('#neTook').textContent); });
            ok('Use again says the report was not kept', /Its report, The other budget, was not kept/.test($('#neTook').textContent) && $('#neRep').hidden, $('#neTook').textContent);
            // the report again, for that list: the steps stay
            pre = 'New words';
            await handOver({ subject: 'August', html: BODY, files: FILES, to: '' });
            next(function () { location.href = opened; });
        },
        async function () {
            await until(function () { return /cannot open/.test(sum()) && pv().querySelector('#T'); });
            ok('a report with nobody in To: goes to the list that was here', /^2 people get it/.test(sum()) && $('#neSubject').value === 'August' && /The list is as it was/.test($('#neTook').textContent), [sum(), $('#neTook').textContent]);
            $('[data-use]').click();
            await until(function () { return /goes along/.test($('#neTook').textContent); });
            ok('Use again keeps that report when it is in the form already', !$('#neRep').hidden && /goes along as it is in the form now/.test($('#neTook').textContent), $('#neTook').textContent);
            await until(function () { return pv().querySelector('#T'); });
            // one from five days ago, which nobody took out
            await new Promise(function (go) { var q = indexedDB.open('pnb_handover', 1); q.onsuccess = function () { var t = q.result.transaction('mail', 'readwrite'); t.objectStore('mail').put({ token: 'old', by: 'adm', at: Date.now() - 5 * 86400000 }); t.oncomplete = function () { q.result.close(); go(); }; }; });
            next(function () { location.href = 'notice_email.php#r=' + new Array(33).join('a'); });
        },
        async function () {
            await until(function () { return $('#neTook').textContent; });
            await until(function () { return /^Report: The other/.test(repText()); });
            ok('a report no longer here is said, and the form as it was is kept', /no longer in this browser.*What was here before is still here/.test($('#neTook').textContent) && /^July budget/.test($('#neSubject').value) && !$('#neRep').hidden, [$('#neTook').textContent, $('#neSubject').value, repText()]);
            var keys = await new Promise(function (go) { var q = indexedDB.open('pnb_handover', 1); q.onsuccess = function () { var a = q.result.transaction('mail').objectStore('mail').getAllKeys(); a.onsuccess = function () { q.result.close(); go(a.result); }; }; });
            ok('what is older than a day is taken out as the page opens', keys.length && keys.indexOf('old') < 0, keys.length);
            await fetch('/__out', { method: 'POST', body: JSON.stringify({ R: R, errs: window.__errs, end: true }) });
        }
    ];
    PARTS[part]().catch(function (e) { R.push({ name: 'part ' + part, ok: false, info: String(e && e.stack || e) }); return fetch('/__out', { method: 'POST', body: JSON.stringify({ R: R, errs: window.__errs, end: false }) }); });
})();
