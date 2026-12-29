/*
 * The clicking half of the noticemail suite (2026-12-11): page.py puts this at the end of notice_email.php and system_notice.php in its lab.
 * It goes through the two pages as a person would, one PART per page load (sessionStorage says which is next), and leaves
 * { R: [{ name, ok, info }], errs, mailed, end } at /__out when it is through.
 */
(function () {
    'use strict';
    var S = sessionStorage, R = JSON.parse(S.getItem('T_R') || '[]'), ERR = JSON.parse(S.getItem('T_E') || '[]'), part = +(S.getItem('T_P') || 0), mailed = +(S.getItem('T_M') || 0), P = window.__PARITY;

    /** --first (a mutant): one failure says it all, and every later step would wait for what never comes. */
    function ok(name, cond, info) { R.push({ name: name, ok: !!cond, info: cond ? undefined : info }); if (!cond && P.first) { throw P; } }
    function same(name, want, got) { ok(name, JSON.stringify(want) === JSON.stringify(got), got); }
    function $(s, r) { return (r || document).querySelector(s); }
    function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(f, ms) { var end = Date.now() + (ms || 8000), v; while (Date.now() < end) { v = f(); if (v) { return v; } await sleep(20); } return null; }
    async function flag(n, v) { await fetch('/__flag?n=' + n + (v === undefined ? '' : '&v=' + encodeURIComponent(v))); }
    function set(el, v) { el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' || el.classList.contains('pnb-day-in') ? 'change' : 'input', { bubbles: true })); }
    function key(el, k) { var e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; }
    /** True when the page took it; false: it is left to the browser, which a made-up event does not move. */
    function paste(el, t) { var d = new DataTransfer(), e; d.setData('text', t); el.focus(); e = new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; }
    function step(i) { return $('#neSteps').children[i]; }
    function pills(i) { return all('.pnb-pill[data-v]', step(i)).map(function (p) { return p.getAttribute('data-v'); }); }
    function count(i) { return $('.ne-n', step(i)).textContent.replace(/\s+/g, ' ').trim(); }
    function note(i) { return $('.ne-note', step(i)).textContent; }
    function sum() { return $('#neSum').innerText.replace(/\s+/g, ' ').trim(); }
    function say() { return $('#neSay').textContent; }
    /** The list for the steps as they are now has arrived. */
    async function settled() { await until(function () { return !/Finding/.test(sum()); }); await sleep(0); }
    function rows() { return all('#neList tbody tr').map(function (r) { return all('td', r).slice(1).map(function (d) { return d.textContent; }); }); }
    function box(k) { return $('#neList input[data-k="' + k + '"]'); }
    function button(t, r) { return all('button', r).filter(function (b) { return b.textContent.trim() === t; })[0]; }
    function focused() { var a = document.activeElement; return a ? a.id || a.className.split(' ')[0] : ''; }
    function link(o) { return 'notice_email.php#a=' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    function saved() { S.setItem('T_R', JSON.stringify(R)); S.setItem('T_E', JSON.stringify(ERR.concat(window.__errs))); S.setItem('T_M', mailed); }
    /** On to the next part, which starts at the next page load. */
    function next(go) { S.setItem('T_P', part + 1); saved(); go(); }
    async function done(end) { saved(); await fetch('/__out', { method: 'POST', body: JSON.stringify({ R: R, errs: JSON.parse(S.getItem('T_E')), mailed: mailed, end: end }) }); }
    /** Every step anew: [{ do, who, of, vals, win }]. The page is loaded again with them. */
    function list(steps, msg) { next(function () { location.href = link({ steps: steps, msg: msg || {} }); if (/notice_email/.test(location.pathname)) { location.reload(); } }); }
    var copied = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { copied = t; return Promise.resolve(); } } });
    window.scrollTo = function () { };

    /* The page's requests, by what they ask for: FAIL.find = 1 loses the next one, LOSE.find = 1 its answer only, STUB.find = function (answer) { } changes it, gate('find') keeps it until .go(). */
    var FAIL = {}, LOSE = {}, STUB = {}, GATE = {}, fetch0 = window.fetch;
    window.fetch = function (u, o) {
        var m = o && typeof o.body === 'string' ? /(?:^|&)do=([a-z]+)/.exec(o.body) : null, k = m ? m[1] : '', st = STUB[k], g = GATE[k], p;
        if (FAIL[k] > 0) { FAIL[k]--; return Promise.reject(new TypeError('Failed to fetch')); }
        p = fetch0.apply(this, arguments);
        if (LOSE[k] > 0) { LOSE[k]--; return p.then(function () { throw new TypeError('Failed to fetch'); }); }
        if (st) { p = p.then(function (r) { return r.json(); }).then(function (d) { st(d); return new Response(JSON.stringify(d), { status: 200 }); }); }
        if (g) { g.n++; p = p.then(function (r) { return r.text().then(function (t) { g.got++; return g.open.then(function () { return new Response(t, { status: r.status, headers: r.headers }); }); }); }); }
        return p;
    };
    /** g.n: asked for. await g.here(): the answer has come and only waits for g.go(). (2026-12-28, faultfix4) */
    function gate(k) { var g = { n: 0, got: 0, here: function () { return until(function () { return g.got; }); } }; g.open = new Promise(function (y) { g.go = function () { delete GATE[k]; y(); }; }); GATE[k] = g; return g; }
    /** A send put on file and left there, as by a tab that was closed. */
    async function filed(c, people, subject) {
        var r = await fetch('notice_email.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: 'csrf=' + window.PNB_NOTICE_EMAIL.csrf + '&do=start&j=' + encodeURIComponent(JSON.stringify({
            id: new Array(33).join(c), msg: { subject: subject, text: 'x', look: 'info', from: 'penumbra' }, steps: [{ 'do': 'add', who: 'people', vals: people.map(function (p) { return p[0]; }) }], to: people })) });
        return (await r.json()).ok;
    }
    function took() { return $('#neTook').textContent; }

    var PARTS = [

        /* ---- 0: a first visit ---- */
        async function () {
            P.cases.forEach(function (c, i) { same('page and server read a value alike: ' + c.join(' / '), P.norm[i], P.fnNorm(c[0], c[1], c[2])); });
            same('...and agree on which steps need one', P.needs.map(function (n) { return n[2]; }), P.needs.map(function (n) { return P.fnNeeds({ who: n[0], of: n[1] }); }));

            await settled();
            same('a first visit: one step, waiting for a report', [1, 'visited', 'report', '90', 'Nobody yet.', 'Pick at least one report.'], [$('#neSteps').children.length, $('.ne-who').value, $('.ne-of').value, $('.ne-win').value, sum(), note(0)]);
            $('#neSend').click();
            ok('Send says what is missing and goes there', say() === 'Step 1 is not finished. Pick at least one report.' && focused() === 'ne-in' && !$('#neDlg').open, [say(), focused()]);
            await until(function () { return $('#neReports').children.length; });

            var inp = $('.ne-in');
            set(inp, 'budget');
            same('typing offers reports by title and ID', ['Budget by college', 'The other budget'], all('.au-list .pnb-person-name', step(0)).map(function (n) { return n.textContent; }).slice(0, 2));
            ok('...the first one marked, and the box says so', inp.getAttribute('aria-expanded') === 'true' && inp.getAttribute('aria-activedescendant') === $('.au-list li.on', step(0)).id);
            key(inp, 'Enter');
            same('Enter takes it', [['budget'], '', false], [pills(0), inp.value, !$('.au-list', step(0)).hidden]);
            same('...and the pill shows its title', 'Budget by college', $('.pnb-pill-name', step(0)).textContent);
            await settled();
            same('who that is', ['2 people', '2 people get it.'], [count(0), sum()]);
            same('each with what the list shows', [['Jane Doe', 'jdoe', 'jane_doe@ncsu.edu', 'Electrical Engineering', '2026-06-12'], ['Bob Roe', 'bob', 'bob@ncsu.edu', 'Civil Engineering', '2026-03-18']], rows());
            set(inp, 'budget');
            key(inp, 'ArrowDown');
            key(inp, 'Escape');
            ok('Escape closes the suggestions', $('.au-list', step(0)).hidden && inp.value === 'budget');
            set(inp, 'no such report');
            key(inp, 'Enter');
            ok('a report that is not there is named, and stays in the box', /There is no report "no such report"/.test($('.ne-tip', step(0)).textContent) && inp.value === 'no such report', $('.ne-tip', step(0)).textContent);
            set(inp, 'Budget by college');
            key(inp, 'Escape');
            key(inp, 'Enter');
            ok('a title two reports have is asked about, not guessed', $('.ne-tip', step(0)).textContent === '2 reports are called "Budget by college". Pick one from the list.' && pills(0).length === 1, $('.ne-tip', step(0)).textContent);
            set(inp, 'lonely');
            key(inp, 'Enter');
            set(inp, 'zzz_*');
            key(inp, 'Enter');
            await settled();
            ok('a pattern that fits nothing is marked, and said under the step', note(0) === 'There is no report zzz_*.' && $('.pnb-pill[data-v="zzz_*"]').classList.contains('is-flagged') && !$('.pnb-pill[data-v="budget"]').classList.contains('is-flagged'), note(0));
            inp.focus();
            key(inp, 'Backspace');
            ok('Backspace in an empty box goes to the last pill', document.activeElement === $('.pnb-pill[data-v="zzz_*"] .pnb-pill-x'));
            key(document.activeElement, 'Delete');
            same('...and Delete takes it off', ['budget', 'lonely'], pills(0));
            $('.pnb-pill[data-v="lonely"] .pnb-pill-x').click();
            await settled();

            // a second step
            $('[data-do="add"]').click();
            same('"Add more people": a step, and the focus on it', [2, 'ne-who', 'add'], [$('#neSteps').children.length, focused(), $('.ne-do', step(1)).value]);
            set($('.ne-who', step(1)), 'people');
            var b = $('.ne-in', step(1));
            paste(b, 'JDoe; "Abel, Cat" <cat@ncsu.edu>\nnobody_here\r\n14zz!');
            same('a pasted list, in any of its shapes', ['jdoe', 'cat', 'nobody_here', '14zz!'], pills(1));
            await settled();
            same('what the second step adds', 'adds 2 of 3, the rest were already there 4 people', count(1));
            ok('the people it knows by name; what can be nobody\'s is said', $('.pnb-pill[data-v="cat"] .pnb-pill-name').textContent === 'Cat Abel' && note(1) === 'Not a Unity ID, an address or an OUC: 14zz!.', note(1));
            same('who is not in the directory is marked and counted', [true, '4 people get it. 1 person is not in the campus directory (students and addresses outside NC State never are). Show'], [$('.pnb-pill[data-v="nobody_here"]').classList.contains('is-flagged'), sum()]);
            same('...and which step added whom', [['Cat Abel', '2'], ['Jane Doe', '1, 2']], rows().slice(0, 2).map(function (r) { return [r[0], r[5]]; }));
            set(b, 'jan');
            await until(function () { return !$('.au-list', step(1)).hidden; });
            ok('people are found by name', /Jane Doe/.test($('.au-list', step(1)).textContent) && !$('.au-list li.on', step(1)));
            key(b, 'Enter');
            same('...and nobody is chosen for you: it says what to do', [4, 'Pick someone from the list (arrow keys, then Enter), or type a comma to add "jan" as it is.'], [pills(1).length, $('.ne-tip', step(1)).textContent]);
            set(b, 'bob');
            key(b, 'Enter');
            await until(function () { return pills(1).length === 5; });
            same('a Unity ID typed whole is', 'bob', pills(1)[4]);
            set(b, 'stud');
            key(b, ',');
            same('a comma takes it as it is typed', 'stud', pills(1)[5]);
            paste(b, 'jdoe, bob');
            ok('twice is said', /already here/.test($('.ne-tip', step(1)).textContent), $('.ne-tip', step(1)).textContent);
            await settled();

            // a third and a fourth: keep and leave out
            $('[data-do="drop"]').click();
            await settled();
            same('"Leave some out" starts with the administrators', ['drop', 'admin', 'leaves out 0 5 people'], [$('.ne-do', step(2)).value, $('.ne-who', step(2)).value, count(2)]);
            $('[data-do="keep"]').click();
            same('"Keep only some" asks for an OUC', ['keep', 'dir', 'ouc'], [$('.ne-do', step(3)).value, $('.ne-who', step(3)).value, $('.ne-of', step(3)).value]);
            await settled();
            ok('...and until it has one, nothing can be sent', note(3) === 'Pick at least one OUC.' && sum().indexOf('5 people so far. Step 4 is not finished.') === 0 && $('#neSend').textContent === 'Send' && ($('#neSend').click(), say() === 'Step 4 is not finished. Pick at least one OUC.'), [note(3), sum(), say()]);
            var d = $('.ne-in', step(3));
            set(d, '1402');
            key(d, 'Enter');
            same('a 4-digit unit can be typed', ['1402', 'OUC 1402'], [pills(3)[0], $('.pnb-pill-name', step(3)).textContent]);
            await settled();
            same('what it keeps', ['keeps 1 of 5 1 person', '1 person gets it.', ''], [count(3), sum(), say()]);
            $('.ne-ico[aria-label="Move step 4 up"]').click();
            same('a step moves up', ['keep', 'drop'], [$('.ne-do', step(2)).value, $('.ne-do', step(3)).value]);
            ok('...and the focus with it, on the same button', document.activeElement === $('.ne-up', step(2)));
            document.activeElement.click();
            ok('...until it is the second, which has none: never on Remove', document.activeElement === $('.ne-do', step(1)) && $('.ne-do', step(1)).value === 'keep' && !$('.ne-up', step(1)), focused());
            $('.ne-ico[aria-label="Move step 3 up"]').click();
            await settled();
            $('.ne-ico[aria-label="Remove step 1"]').click();
            same('the first step gone, the next one starts the list', [3, true, 'people'], [$('#neSteps').children.length, !$('.ne-do', step(0)), $('.ne-who', step(0)).value]);
            $('.ne-ico[aria-label="Remove step 2"]').click();
            $('.ne-ico[aria-label="Remove step 2"]').click();
            await settled();
            same('...and it is a whole list by itself', ['5 people', 1], [count(0), $('#neSteps').children.length]);
            ok('one step is never taken away', !$('.ne-ico', step(0)));

            // who is ticked
            box('bob').click();
            same('a tick taken off', ['4 people get it.', true], [sum().slice(0, 16), box('bob').closest('tr').className === 'off']);
            ok('the box at the top shows that some are', $('#neAll').indeterminate && !$('#neAll').checked);
            $('[data-only="off"]').click();
            same('Show lists those', [['Bob Roe'], 'neList'], [rows().map(function (r) { return r[0]; }), focused()]);
            $('[data-only=""]').click();
            same('...and everyone again', 5, rows().length);
            set($('#neFind'), 'physics');
            same('Find on the list', ['Cat Abel'], rows().map(function (r) { return r[0]; }));
            $('#neAll').click();
            same('the top box ticks what is listed, no more', '3 people get it.', sum().slice(0, 16));
            $('#neAll').click();
            set($('#neFind'), '');
            $('#neAll').click();   // some are ticked: all
            $('#neAll').click();   // and none
            same('every tick taken off', ['Nobody gets it. You took the tick off 5. Show', 'Send'], [sum(), $('#neSend').textContent]);
            $('#neAll').click();
            box('bob').click();
            set($('#neFind'), 'zzz');
            ok('nobody found', /Nobody on the list matches/.test($('#neList').textContent));
            set($('#neFind'), '');
            $('[data-copy="mail"]').click();
            await until(function () { return $('#neCopied').textContent; });
            same('the addresses of those ticked', ['cat@ncsu.edu, jane_doe@ncsu.edu, nobody_here@ncsu.edu, stud@ncsu.edu', 'Copied 4 addresses.'], [copied, $('#neCopied').textContent]);
            set($('#neFind'), 'abel');
            $('[data-copy="mail"]').click();
            await until(function () { return /everyone/.test($('#neCopied').textContent); });
            same('...with only some of them on screen it is said that it takes them all', 'Copied 4 addresses: everyone ticked, not only those shown.', $('#neCopied').textContent);
            set($('#neFind'), '');
            set($('#neSep'), '\n');
            $('[data-copy="uid"]').click();
            await until(function () { return /Unity/.test($('#neCopied').textContent); });
            same('their Unity IDs, one to a line', ['cat\njdoe\nnobody_here\nstud', 'Copied 4 Unity IDs.', '\n'], [copied, $('#neCopied').textContent, localStorage.getItem('pnb_notice_email_sep')]);

            // a window of two days
            set($('.ne-who'), 'visited');
            set($('.ne-of'), 'any');
            set($('.ne-win'), 'custom');
            same('between two dates: two boxes, filled in', [2, true], [all('.pnb-day-in').length, all('.pnb-day-in').every(function (x) { return /^\d\d\/\d\d\/\d{4}$/.test(x.value); })]);
            set($('.pnb-day-in'), '');
            await settled();
            same('one left empty', ['Pick both days.', 'Nobody yet.'], [note(0), sum()]);
            set($('.pnb-day-in'), '6/11/2026');   // (2026-12-25, daybox2) typed as on paper
            set(all('.pnb-day-in')[1], '6/12/2026');
            await settled();
            ok('...and both', /^\d+ people$/.test(count(0)) && rows().some(function (r) { return r[1] === 'jdoe'; }), count(0));
            list([{ who: 'people', vals: ['jdoe', 'bob', 'cat', 'ext@duke.edu', 'nobody_here'] }, { 'do': 'drop', who: 'people', vals: ['cat'] }]);
        },

        /* ---- 1: a list handed over in a link ---- */
        async function () {
            await settled();
            same('a list handed over: its steps, and a clean address', [['jdoe', 'bob', 'cat', 'ext@duke.edu', 'nobody_here'], ['cat'], ''], [pills(0), pills(1), location.hash]);
            same('...who it comes to', '4 people get it.', sum().slice(0, 16));
            ok('someone it takes off is named too', $('.pnb-pill-name', step(1)).textContent === 'Cat Abel');
            box('bob').click();
            set($('#neSubject'), 'Down Friday');
            set($('#neText'), 'Hello **all**.');
            set($('#neFrom'), 'me');
            set($('#neLink'), 'nosuch');
            await until(function () { return /No report/.test(say()); });
            same('a button to no report is said while writing', 'No report has the ID nosuch.', say());
            $('#neSend').click();
            ok('...and nothing goes until it is right', !$('#neDlg').open && focused() === 'neLink');
            set($('#neLink'), 'budget');
            await until(function () { return /Open the report/.test($('#nePv').srcdoc); });
            var pv = $('#nePv').contentDocument;   // (2026-12-28, faultfix3) no body for a moment while the frame is written anew: the test stopped there on a busy PC
            await until(function () { pv = $('#nePv').contentDocument; return pv && pv.body && /Hello all/.test(pv.body.textContent) && /Open the report/.test(pv.body.textContent); });
            ok('the preview is the message', /Down Friday/.test(pv.body.textContent) && $('strong', pv) && $('strong', pv).textContent === 'all' && $('#nePvHead').textContent === 'From: Ada Min via Penumbra <no-reply@ncsu.edu> · Subject: [Penumbra] Down Friday', $('#nePvHead').textContent);
            same('...and what was wrong is no longer said', '', say());
            next(function () { location.reload(); });
        },

        /* ---- 2: after a reload; a send of three ---- */
        async function () {
            await settled();
            same('a reload keeps the list, the ticks and the message', [['jdoe', 'bob', 'cat', 'ext@duke.edu', 'nobody_here'], '3 people get it.', false, 'Down Friday', 'Hello **all**.', 'me', 'budget'],
                [pills(0), sum().slice(0, 16), box('bob').checked, $('#neSubject').value, $('#neText').value, $('#neFrom').value, $('#neLink').value]);
            $('#neTest').click();
            $('#neTest').click();
            await until(function () { return /^Test sent/.test(say()); });
            mailed++;   // twice pressed, one test
            same('a test, to yourself', 'Test sent to adm@ncsu.edu.', say());
            var b = $('#neSend'), dlg = $('#neDlg');
            same('the button says how many', 'Send to 3 people…', b.textContent);
            await flag('MOVED', '1');
            b.click();
            ok('Send asks first', dlg.open && $('#neDlgH').textContent === 'Send this to 3 people?' && focused() === 'secondary' && document.activeElement.textContent === 'Cancel', [$('#neDlgH').textContent, focused()]);
            var dd = all('#neAsk dd').map(function (x) { return x.textContent; });
            same('...with the subject, the sender, who, and the steps', ['Down Friday', 'Ada Min via Penumbra', 'Jane Doe, Ed Extern, nobody_here', 'These people: jdoe, bob, cat, ext@duke.edu and 1 more', 'Leave out: These people: cat'], dd);
            same('...and what to look at twice', ['Not in the campus directory: nobody_here.'], all('#neAsk li').map(function (x) { return x.textContent; }));
            ok('three is not enough to ask for the number', !$('#neAsk input'));
            button('Send to 3 people', dlg).click();
            await until(function () { return /nothing was sent/.test($('#neAskSay').textContent); });
            ok('an address changed since: nothing goes, and it says who', /^The directory changed since this list was drawn \(jdoe\)/.test($('#neAskSay').textContent) && dlg.open, $('#neAskSay').textContent);
            same('...and there is only Close', ['Close'], all('#neDgo button').map(function (x) { return x.textContent; }));
            button('Close', dlg).click();
            await settled();
            same('...the list has been read again', 'jane.doe@ncsu.edu', rows().filter(function (r) { return r[1] === 'jdoe'; })[0][2]);
            await flag('MOVED');
            $('.ne-ico[aria-label="Remove step 2"]').click();
            $('.pnb-pill[data-v="cat"] .pnb-pill-x').click();
            await settled();
            b.click();
            button('Cancel', dlg).click();
            ok('Cancel sends nothing', !dlg.open);
            b.click();
            button('Send to 3 people', dlg).click();
            button('Send to 3 people', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            mailed += 3;
            same('it goes, once', ['Sent to 3 of 3 people.', ['Close']], [$('#neRunSay').textContent, all('#neDgo button').map(function (x) { return x.textContent; })]);
            button('Close', dlg).click();
            same('the message leaves the form, the list stays', ['', '', '', 4], [$('#neSubject').value, $('#neText').value, $('#neLink').value, pills(0).length]);
            await until(function () { return all('#neJobs tbody tr').length; });
            same('it is under Sent before', ['Down Friday', 'Ada Min', 'Sent to 3 of 3 people.'], all('#neJobs tbody tr:first-child td').slice(1, 4).map(function (x) { return x.textContent; }));
            $('[data-use]').click();
            await until(function () { return $('#neSubject').value; });
            await settled();
            same('...said, with a way back, and the focus goes there', ['The message and the list of that send are in the form again. Undo', 'neTook'], [took(), focused()]);
            same('Use again: the message, the button and the list', ['Down Friday', 'Hello **all**.', 'budget', 'me', 4, '4 people get it.'], [$('#neSubject').value, $('#neText').value, $('#neLink').value, $('#neFrom').value, pills(0).length, sum().slice(0, 16)]);
            set($('#neSubject'), ' down   friday');
            same('the next change says no more about it', '', took());
            b.click();
            ok('the same subject again is said, however it is written', all('#neAsk li').some(function (x) { return /^A notice with this subject went to 3 people on /.test(x.textContent); }), $('#neAsk').textContent);
            button('Cancel', dlg).click();
            list([{ who: 'dir', of: 'ouc', vals: ['06'] }], { subject: 'Many <b>', text: 'x', look: 'critical' });
        },

        /* ---- 3: many people, a stop, the mail server down ---- */
        async function () {
            await settled();
            var n = +/^(\d+) people/.exec(sum())[1], b = $('#neSend'), dlg = $('#neDlg'), yes, inp;
            ok('a big list', n >= 50 && $('#neLook').value === 'critical', n);
            b.click();
            inp = $('#neAsk input');
            ok('50 and more: the number has to be typed', inp && document.activeElement === inp);
            yes = button('Send to ' + n + ' people', dlg);
            inp.value = String(n - 1);
            yes.click();
            ok('...the right one', dlg.open && $('#neAskSay').textContent === 'Type ' + n + ' first: the number of people this goes to.', $('#neAskSay').textContent);
            await flag('SLOW', '1');
            inp.value = n + '';
            key(inp, 'Enter');
            await until(function () { return +$('#neBar').value > 0; }, 15000);
            ok('it says how far it is', +$('#neBar').max === n && $('#neRunSay').textContent.indexOf($('#neBar').value + ' of ' + n) === 0 && !$('#neRun').hidden, $('#neRunSay').textContent);
            var e = new Event('cancel', { cancelable: true });
            dlg.dispatchEvent(e);
            var u = new Event('beforeunload', { cancelable: true });
            window.dispatchEvent(u);
            ok('Escape does not close it, and leaving the page asks first', e.defaultPrevented && u.defaultPrevented && dlg.open);
            dlg.close();   // what the browser does on a second Escape
            await sleep(50);
            ok('...nor does a second Escape', dlg.open && document.activeElement === button('Stop', dlg), [dlg.open, focused()]);
            FAIL.stop = 1;
            button('Stop', dlg).click();
            ok('Stop says it is stopping, and keeps the focus', /Stopping/.test($('#neRunSay').textContent) && button('Stop', dlg).getAttribute('aria-disabled') === 'true' && document.activeElement === button('Stop', dlg), $('#neRunSay').textContent);
            await until(function () { return button('Stop', dlg).getAttribute('aria-disabled') === null; });
            ok('...and when that did not arrive, it can be pressed again', /could not be reached/.test($('#neRunSay').textContent) && button('Stop', dlg).getAttribute('aria-disabled') === null, $('#neRunSay').textContent);
            button('Stop', dlg).click();
            await flag('SLOW');
            await until(function () { return $('#neDlgH').textContent === 'Not finished'; }, 20000);
            var sent = +/^Sent to (\d+) of /.exec($('#neRunSay').textContent)[1];
            ok('Stop stops it, and says how many are left', sent > 0 && sent < n && $('#neRunSay').textContent.indexOf('It was stopped with ' + (n - sent) + ' to go.') > 0, $('#neRunSay').textContent);
            same('...the message is still in the form', 'Many <b>', $('#neSubject').value);
            await flag('DOWN', '1');
            button('Send the rest', dlg).click();
            await until(function () { return /did not take the last ones/.test($('#neRunSay').textContent); }, 15000);
            ok('the mail server down: it says why, and everybody left waits', $('#neRunSay').textContent === 'Sent to ' + sent + ' of ' + n + ' people. The mail server did not take the last ones (SMTP server response: 421 4.3.2 not taking mail now), so ' + (n - sent) + ' people are still waiting.' &&
                button('Send the rest', dlg), $('#neRunSay').textContent);
            button('Close', dlg).click();
            await flag('DOWN');
            await until(function () { return $('[data-rest]'); });
            $('[data-rest]').click();
            same('from Sent before, it asks first: how many, what, and that it is the message the others got', ['Send it to the ' + (n - sent) + ' people still waiting?', ['Subject', 'Message', 'Started', 'So far'], 'Many <b>', 'As the others got it. What is in the form now is not sent.'],
                [$('#neDlgH').textContent, all('#neAsk dt').map(function (x) { return x.textContent; }), all('#neAsk dd')[0].textContent, all('#neAsk dd')[1].textContent]);
            inp = $('#neAsk input');
            if (inp) { inp.value = n - sent; }
            button('Send to ' + (n - sent) + ' people', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; }, 20000);
            mailed += n;
            same('...then the rest goes out: everybody once', 'Sent to ' + n + ' of ' + n + ' people.', $('#neRunSay').textContent);
            button('Close', dlg).click();
            await until(function () { return !$('[data-rest]'); });
            same('the button it came from is gone: the focus goes to the heading', 'neJobsH', focused());
            ok('a subject with markup is text in the table', $('#neJobs tbody td:nth-child(2)').textContent === 'Many <b>');

            // the database down, and up again
            await flag('DBDOWN', '1');
            set($('.ne-of'), 'all');
            await settled();
            same('the database does not answer: no list, and nothing to send', ['not read', 'Nobody yet. Step 1 could not be read. Try again'], [count(0), sum()]);
            b.click();
            ok('...Send says so', !dlg.open && /^Step 1: This step could not be read/.test(say()), say());
            await flag('DBDOWN');
            $('[data-again]').click();
            await settled();
            ok('Try again', /^\d+ people get it/.test(sum()) && say() === '', [sum(), say()]);
            ok('a long list is drawn a part at a time', all('#neList tbody tr').length === 200 && $('[data-rows]'));
            $('[data-rows]').click();
            ok('...and more when asked', all('#neList tbody tr').length > 400 && !$('[data-rows]'), all('#neList tbody tr').length);
            list([{ who: 'people', vals: ['jdoe'] }]);
        },

        /* ---- 4: a list handed over on top of another one ---- */
        async function () {
            await settled();
            same('a list handed over on top of another: said, with a way back', ['The list handed over took the place of what was here. Undo', ['jdoe']], [took(), pills(0)]);
            button('Undo', $('#neTook')).click();
            await settled();
            same('...which brings it back', ['dir', 'all', 'What was here before is back.', 'neTook'], [$('.ne-who').value, $('.ne-of').value, took(), focused()]);
            set($('#neSubject'), 'Half written');
            next(function () { location.href = link({ steps: [{ who: 'people', vals: ['jdoe', 'bob', 'cat', 'adm'] }] }); location.reload(); });
        },

        /* ---- 5: answers that come late, get lost or are not whole; what is typed and not added ---- */
        async function () {
            await settled();
            same('a list with no message of its own keeps the one being written', ['Half written', 4], [$('#neSubject').value, pills(0).length]);

            var g = gate('find'), b, t, h;
            $('.pnb-pill[data-v="cat"] .pnb-pill-x').click();
            await g.here();
            $('[data-do="drop"]').click();   // the administrators: the steps change again before the answer is there
            g.go();
            await sleep(150);
            ok('a late answer to the steps as they were is not taken for the list', /Finding/.test(sum()) && $('#nePeople').classList.contains('ne-old') && $('#neSend').textContent === 'Send', [sum(), $('#neSend').textContent]);
            $('#neSend').click();
            ok('...nor can it be sent', !$('#neDlg').open && /still being read/.test(say()), say());
            await settled();
            same('...the one to the steps as they are is', ['2 people get it.', 'Send to 2 people\u2026', ['Jane Doe', 'Bob Roe']], [sum(), $('#neSend').textContent, rows().map(function (r) { return r[0]; })]);

            g = gate('find');
            $('.ne-ico[aria-label="Remove step 2"]').click();
            box('bob').click();
            $('#neFind').focus();
            set($('#neFind'), 'jane');
            same('while it is read again, the list before can be searched and ticked', [['Jane Doe'], false, 'neFind', 'Finding them\u2026'], [rows().map(function (r) { return r[0]; }), $('#nePeople').hidden, focused(), sum()]);
            set($('#neFind'), '');
            g.go();
            await settled();
            same('...and the tick is still off when the new one is there', ['2 people get it. You took the tick off 1. Show', false], [sum(), box('bob').checked]);

            FAIL.find = 1;
            $('.pnb-pill[data-v="adm"] .pnb-pill-x').click();
            await settled();
            same('a read that gets lost: said, and the list before stays', ['The list could not be read. Try again', 'The server could not be reached. Check the connection and try again.', false], [sum(), $('#neErr').textContent, $('#nePeople').hidden]);
            $('[data-copy="mail"]').click();
            same('...without being copied for the new one', 'The list could not be read.', $('#neCopied').textContent);
            $('[data-again]').click();
            await settled();
            same('...and read when asked again', ['1 person gets it. You took the tick off 1. Show', true, 'neSum'], [sum(), $('#neErr').hidden, focused()]);

            STUB.find = function (d) { d.steps[1] = { n: 0, left: 2, err: 'This step could not be read from the database just now.' }; d.ready = false; };
            $('[data-do="drop"]').click();
            await settled();
            same('one step that could not be read: what there is, is not the list', ['1 person so far. Step 2 could not be read. Try again You took the tick off 1. Show', 'Send'], [sum(), $('#neSend').textContent]);
            $('[data-copy="mail"]').click();
            same('...it is not copied', 'Step 2: This step could not be read from the database just now.', $('#neCopied').textContent);
            delete STUB.find;
            $('[data-again]').click();
            await settled();
            same('...and whole again', '1 person gets it. You took the tick off 1. Show', sum());
            $('.ne-ico[aria-label="Remove step 2"]').click();

            b = $('.ne-in', step(0));
            set(b, 'stu');
            $('#neSend').click();
            t = 'Step 1: "stu" is typed but not added. Press Enter to add it, or clear the box.';
            same('a name that is typed and not added: Send says so, and goes there', [t, 'ne-in', false], [say(), focused(), $('#neDlg').open]);
            $('[data-copy="uid"]').click();
            same('...Copy too', t, $('#neCopied').textContent);
            set(b, '');
            same('...and with the box empty it is no longer said', '', say());

            paste(b, 'Jane\tjane_doe@ncsu.edu\t1401\r\nNell\tnou@ncsu.edu\t0601\r\n');
            same('rows of a spreadsheet: of a row with an address in it, the address is the person', ['jdoe', 'bob', 'jane_doe', 'nou'], pills(0));
            paste(b, 'cat\t1701\r\nowner1\t0601');
            await settled();
            same('...one without is named as unread, and its OUC adds nobody', ['Not a Unity ID, an address or an OUC: cat 1701, owner1 0601.', '3 people'], [note(0), count(0)]);
            paste(b, '98, 14011');
            await settled();
            ok('an OUC nobody is in is named as one', /Nobody active is in OUC 98\.$/.test(note(0)) && /: cat 1701, owner1 0601, 14011\. /.test(note(0)), note(0));

            t = pills(0);
            set($('.ne-who', step(0)), 'visited');
            same('another kind of step starts empty', [[], 'report', 'ne-who'], [pills(0), $('.ne-of', step(0)).value, focused()]);
            b = $('.ne-in', step(0));
            set(b, 'budget');
            key(b, 'Enter');
            set($('.ne-of', step(0)), 'tag');
            same('...another choice too, and the focus stays on the menu: an arrow key must not leave it', [[], 'ne-of'], [pills(0), focused()]);
            b = $('.ne-in', step(0));
            same('...nor one the page builds', ['', 'true', 'true', 'other', 'off', 'text'], ['data-1p-ignore', 'data-lpignore', 'data-bwignore', 'data-form-type', 'autocomplete', 'type'].map(function (a) { return b.getAttribute(a); }));
            set(b, 'COMPLI');
            paste(b, 'AWARDS, FINANCE');
            same('a list pasted beside something typed: what was typed is not lost', [['AWARDS', 'FINANCE'], 'COMPLI', 'There is no tag "COMPLI". Pick one from the list.'], [pills(0), b.value, $('.ne-tip', step(0)).textContent]);
            set($('.ne-of', step(0)), 'report');
            same('...and what was picked is there when it comes back', ['budget'], pills(0));
            b = $('.ne-in', step(0));
            ok('a title with a comma in it is pasted as one', !paste(b, 'Space, by floor') && paste(b, 'lonely, space-f') && pills(0).join() === 'budget,lonely,space-f', pills(0));
            $('.pnb-pill[data-v="lonely"] .pnb-pill-x').click();
            $('.pnb-pill[data-v="space-f"] .pnb-pill-x').click();
            set($('.ne-who', step(0)), 'owner');
            same('visitors of a report, owners of it', ['budget'], pills(0));
            set($('.ne-who', step(0)), 'people');
            same('the pasted list is there again', t, pills(0));

            paste($('.ne-in', step(0)), new Array(46).join('x').split('').map(function (x, i) { return 'zzq' + i; }).join(', '));
            h = function () { return $('.ne-all button', step(0)); };
            same('of a long list the first forty are shown', [40, 'and ' + (t.length + 5) + ' more'], [pills(0).length, h().textContent]);
            h().focus();
            h().click();
            ok('...all of it when asked, and the focus stays on the button', pills(0).length === t.length + 45 && h().textContent === 'show fewer' && document.activeElement === h(), [pills(0).length, focused()]);
            h().click();
            ok('...and back', pills(0).length === 40 && document.activeElement === h(), [pills(0).length, focused()]);
            all('.ne-all button', step(0))[1].click();
            same('"remove all" does', [[], 'ne-in'], [pills(0), focused()]);
            paste($('.ne-in', step(0)), t.join(', '));

            h = function () { return parseInt($('#nePv').style.height, 10); };
            set($('#neText'), new Array(60).join('A line.\n\n'));
            await until(function () { return h() === 900; });
            t = h();
            set($('#neText'), 'Short.');
            await until(function () { return h() < 500; });
            ok('the preview grows with the message, and shrinks again', t === 900 && h() < 500, [t, h()]);
            next(function () { location.href = link({ steps: [{ who: 'people', vals: ['jdoe'] }, { 'do': 'keep', who: 'zap' }], msg: {} }); location.reload(); });
        },

        /* ---- 6: links that do not read, and who is on the list, in words ---- */
        async function () {
            await settled();
            same('a list with a step this page does not know: none of it, and it says so', ['The list handed over took the place of what was here. The list had a step this page does not know, so pick the people again. Undo', [], 1, 'Nobody yet.'], [took(), pills(0), $('#neSteps').children.length, sum()]);
            button('Undo', $('#neTook')).click();
            await settled();
            next(function () { location.href = 'notice_email.php#a=xyz!'; location.reload(); });
        },
        async function () {
            await settled();
            same('a link that does not read: said, what was here stays, and the address is clean', ['The list in that link could not be read. Pick the people here.', 'Short.', 'jdoe', ''], [took(), $('#neText').value, pills(0)[0], location.hash]);
            list([{ who: 'people', vals: ['gone1', 'gone2', 'twin1', 'twin2', 'bob', 'nobody_here'] }]);
        },
        async function () {
            var h;
            await settled();
            same('who the directory lists as gone is not ticked, and two who share a mailbox are said', ['3 people get it.', '2 people the directory lists as gone are not ticked. Show', '1 person shares a mailbox with somebody else on the list, and a mailbox gets one message.'],
                [$('#neSum b').parentNode.firstChild.textContent + ' get it.', all('#neSum small')[0].textContent, all('#neSum small')[2].textContent]);
            box('gone1').click();
            same('...one of them ticked', '1 of 2 people the directory lists as gone is ticked. Show', $('#neSum small').textContent);
            STUB.find = function (d) { d.people.forEach(function (p) { if (p[0] === 'nobody_here') { p[3] = ''; p[7] = 'nomail'; } }); };
            $('.pnb-pill[data-v="gone2"] .pnb-pill-x').click();
            box('bob').focus();
            h = box('bob');
            await settled();
            ok('the list is drawn again: the focus is still on the person it was on', box('bob') !== h && document.activeElement === box('bob'), focused());
            ok('somebody with no address cannot be ticked', box('nobody_here').disabled && !box('nobody_here').checked && all('#neSum small').some(function (x) { return /^1 person has no address/.test(x.textContent); }), sum());
            ok('...and the box at the top does not count them', $('#neAll').checked && !$('#neAll').indeterminate, [$('#neAll').checked, $('#neAll').indeterminate]);
            $('#neAll').click();
            ok('...so it takes off every tick in one press', /^Nobody gets it/.test(sum()) && !$('#neAll').checked, sum());
            delete STUB.find;
            list([{ who: 'people', vals: ['bob'] }, { 'do': 'drop', who: 'admin' }, { 'do': 'drop', who: 'people', vals: ['cat'] }], { subject: 'Three steps', text: 'x' });
        },

        /* ---- 9: an earlier send again, the rest of one, and one of somebody else's ---- */
        async function () {
            await settled();
            var b = $('#neSend'), dlg = $('#neDlg');
            b.focus();   // as a press does
            b.click();
            button('Send to 1 person', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            mailed++;
            button('Close', dlg).click();
            ok('closing goes back to where it was opened', focused() === 'neSend', focused());
            $('.ne-ico[aria-label="Remove step 3"]').click();
            $('.ne-ico[aria-label="Remove step 2"]').click();
            await settled();
            await until(function () { return $('#neJobs tbody td:nth-child(2)').textContent === 'Three steps'; });
            $('[data-use]').click();
            await until(function () { return $('#neSteps').children.length === 3; });
            await settled();
            same('an earlier send of three steps over a list of one', ['1 person gets it.', ['cat'], 'Three steps'], [sum(), pills(2), $('#neSubject').value]);
            button('Undo', $('#neTook')).click();
            await settled();
            same('...and back', [1, '', '1 person gets it.'], [$('#neSteps').children.length, $('#neSubject').value, sum()]);

            // the mail server is away for all of it; the message is corrected before the rest goes
            paste($('.ne-in', step(0)), 'jdoe, cat');
            set($('#neSubject'), 'First words');
            set($('#neText'), 'x');
            await settled();
            await flag('DOWN', '1');
            b.click();
            button('Send to 3 people', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Not finished'; });
            same('nobody was reached: everybody still waits', 'Sent to 0 of 3 people. The mail server did not take the last ones (SMTP server response: 421 4.3.2 not taking mail now), so 3 people are still waiting.', $('#neRunSay').textContent);
            same('...with the rest to send, and the focus on Close', [['Send the rest', 'Close'], 'Close'], [all('#neDgo button').map(function (x) { return x.textContent; }), document.activeElement.textContent]);
            button('Close', dlg).click();
            set($('#neSubject'), 'Better words');
            await flag('DOWN');
            await until(function () { return $('[data-rest]'); });
            $('[data-rest]').focus();
            $('[data-rest]').click();
            button('Cancel', dlg).click();
            ok('Cancel: nothing goes', !dlg.open && document.activeElement === $('[data-rest]'), focused());
            $('[data-rest]').click();
            button('Send to 3 people', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            mailed += 3;
            button('Close', dlg).click();
            same('the words in the form were not the ones sent, so they stay', 'Better words', $('#neSubject').value);

            // an earlier send is asked for, and Send pressed before it is there
            var g = gate('job'), n = 0, row = function (t) { return all('#neJobs tbody tr').filter(function (r) { return $('td:nth-child(2)', r).textContent === t; })[0]; },
                went = function (t) { return row(t) ? $('td:nth-child(4)', row(t)).textContent : ''; }, words = function (r) { return all('button', r).map(function (x) { return x.textContent; }); };
            $('[data-use]', row('Three steps')).click();
            await until(function () { return g.n; });
            b.click();
            await g.here();
            g.go();
            await sleep(150);
            same('an earlier send that arrives while the question is open changes nothing', ['Better words', 'Better words', 1], [$('#neAsk dd').textContent, $('#neSubject').value, $('#neSteps').children.length]);
            set($('#neSubject'), 'Other words');   // whatever becomes of the form
            button('Send to 3 people', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            mailed += 3;
            button('Close', dlg).click();
            await until(function () { return went('Better words'); });
            same('...what goes is what the question showed', ['Sent to 3 of 3 people.', '', 'Other words'], [went('Better words'), went('Other words'), $('#neSubject').value]);
            g = gate('job');
            $('[data-use]', row('Three steps')).click();
            await until(function () { return g.n; });
            b.click();
            button('Cancel', dlg).click();
            await g.here();
            g.go();
            await sleep(150);
            same('...and one asked for before Send was pressed no longer comes', ['Other words', 1], [$('#neSubject').value, $('#neSteps').children.length]);

            // the server sends, and its answers do not arrive: five times, then the page gives up
            var real = window.setTimeout;
            window.setTimeout = function (f, ms) { return real(f, ms >= 2000 ? 10 : ms); };   // it waits longer and longer before it asks again
            LOSE.step = 5;
            b.click();
            button('Send to 3 people', dlg).click();
            await until(function () { return /lost track/.test($('#neDlgH').textContent); });
            mailed += 3;
            same('no answer any more: its numbers are the last ones heard, and it says so', ['The server could not be reached. Check the connection and try again. At the last count: Sent to 0 of 3 people. 3 to go. It may have gone further since: see Sent before.', ['Send the rest', 'Close']],
                [$('#neRunSay').textContent, words($('#neDgo'))]);
            await until(function () { return went('Other words'); });
            same('...as it has', 'Sent to 3 of 3 people.', went('Other words'));
            STUB.step = function (d) { if (!n++) { d.job.busy = true; d.job.done = false; d.job.left = 0; } };   // another tab is on the last one
            STUB.jobs = function (d) { d.jobs.forEach(function (j) { if (j.subject === 'Better words') { j.done = false; } }); };   // and one broke off after its last one
            button('Send the rest', dlg).click();
            await until(function () { return /^(Sent|Not finished)$/.test($('#neDlgH').textContent); });
            same('carried on, it waits for the other tab, and nobody is mailed again', ['Sent', 'Sent to 3 of 3 people.', 2], [$('#neDlgH').textContent, $('#neRunSay').textContent, n]);
            delete STUB.step;
            window.setTimeout = real;
            button('Close', dlg).click();
            await until(function () { return /broke off/.test(went('Better words')); });
            same('one that broke off after its last message can be finished', ['Sent to 3 of 3 people. It broke off after the last one.', ['Use again', 'Finish it']], [went('Better words'), words(row('Better words'))]);
            $('[data-rest]', row('Better words')).click();
            same('...which is asked first, and sends nothing', ['Finish this send?', ['Cancel', 'Finish it'], true], [$('#neDlgH').textContent, words($('#neDgo')), /Nothing is sent\./.test($('#neAsk').textContent)]);
            delete STUB.jobs;
            button('Finish it', dlg).click();
            await until(function () { return $('#neDlgH').textContent === 'Sent'; });
            button('Close', dlg).click();
            await until(function () { return !/broke off/.test(went('Better words')); });
            same('...and then it is done', ['Sent to 3 of 3 people.', ['Use again']], [went('Better words'), words(row('Better words'))]);

            // one that a closed tab left, seen by its sender and by somebody else
            ok('a send is left half way', await filed('e', [['jdoe', 'jane_doe@ncsu.edu'], ['bob', 'bob@ncsu.edu']], 'Left there'));
            await flag('USER', 'owner2');
            next(function () { location.reload(); });
        },
        async function () {
            await until(function () { return $('#neJobs tbody tr'); });
            var row = all('#neJobs tbody tr').filter(function (r) { return /Left there/.test(r.textContent); })[0], words = function () { return all('button', row).map(function (x) { return x.textContent; }); };
            same('somebody else\'s unfinished send: it can be stopped, not carried on', [['Use again', 'Stop'], 'Sent to 0 of 2 people. 2 to go.'], [words(), $('td:nth-child(4)', row).textContent]);
            $('[data-stop]', row).click();
            await until(function () { row = all('#neJobs tbody tr').filter(function (r) { return /Left there/.test(r.textContent); })[0]; return row && /stopped/.test(row.textContent); });
            same('...which it then is', [['Use again'], 'Sent to 0 of 2 people. It was stopped with 2 to go.'], [words(), $('td:nth-child(4)', row).textContent]);
            await flag('USER');
            next(function () { location.href = 'system_notice.php'; });
        },

        /* ---- 11: the Notice page's button ---- */
        async function () {
            var got = null, read = function () {
                window.open = function (url, target, f) { got = [url, target, f]; return null; };
                $('#nmMail').click();
                var m = /^notice_email\.php#a=([A-Za-z0-9_-]+)$/.exec(got[0]);
                return m ? JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))) : null;
            }, scope = $('#noticeScope'), who = $('#noticeWhoOn');
            same('the tabs: this is On screen', ['On screen', 'By email'], all('.tabs a').map(function (a) { return a.textContent; }));
            $('#nm').value = 'Oracle patching — Friday “6–8”';
            $('#nl').value = 'warn';
            same('All Reports: whoever used Penumbra lately, with the message as typed', { steps: [{ 'do': 'add', who: 'visited', of: 'site', vals: [], win: '90' }], msg: { text: 'Oracle patching — Friday “6–8”', look: 'warn' } }, read());
            same('...in a new tab that knows nothing of this one', ['_blank', 'noopener'], got.slice(1));
            scope.value = 'tag';
            scope.dispatchEvent(new Event('change', { bubbles: true }));
            all('.nm-pick[data-prefix=notice][data-type=tag] input[type=checkbox]').slice(0, 2).forEach(function (c) { c.checked = true; });
            same('two tags: their visitors', ['tag', 2], [read().steps[0].of, read().steps[0].vals.length]);
            who.value = 'list';
            who.dispatchEvent(new Event('change', { bubbles: true }));
            got = null;
            $('#nmMail').click();
            ok('a people list with nobody on it: it says so, and opens nothing for everybody', got === null && /Add at least one Unity ID or OUC/.test($('.nm-who[data-prefix=notice] .nm-who-note').textContent) && focused() === 'noticeWhoIn', [got, focused()]);
            set($('#noticeWhoIn'), 'jdoe');
            $('#nmMail').click();
            ok('...nor with a name that is typed and not added', got === null && /Finish the entry/.test($('.nm-who[data-prefix=notice] .nm-who-note').textContent), $('.nm-who[data-prefix=notice] .nm-who-note').textContent);
            set($('#noticeWhoIn'), '');
            paste($('#noticeWhoIn'), 'jdoe, bob');
            await sleep(300);
            same('...only the people listed', { 'do': 'keep', who: 'people', of: '', vals: ['bob', 'jdoe'] }, read().steps[1]);
            scope.value = 'all';
            scope.dispatchEvent(new Event('change', { bubbles: true }));
            same('All Reports for a list of people: those people, whether they were here or not', [{ 'do': 'add', who: 'people', of: '', vals: ['bob', 'jdoe'] }], read().steps);
            paste($('#noticeWhoIn'), '14,');
            same('...with an OUC among them: of its people, those who were; the ones named as well', [{ 'do': 'add', who: 'visited', of: 'site', vals: [], win: '90' }, { 'do': 'keep', who: 'people', of: '', vals: ['14'] }, { 'do': 'add', who: 'people', of: '', vals: ['bob', 'jdoe'] }], read().steps);
            all('.nm-who[data-prefix=notice] .access-capsule').filter(function (p) { return /14/.test(p.getAttribute('data-value')); })[0].querySelector('.pnb-pill-x').click();
            scope.value = 'tag';
            scope.dispatchEvent(new Event('change', { bubbles: true }));
            read();
            next(function () { location.href = got[0]; });
        },

        /* ---- 12: what it opens ---- */
        async function () {
            await settled();
            same('the page it opens: that list and that message', ['Oracle patching — Friday “6–8”', 'warn', 2, ['bob', 'jdoe']], [$('#neText').value, $('#neLook').value, pills(0).length, pills(1)]);
            ok('...read and counted, and nothing sent', /keeps \d of \d+/.test(count(1)) && !$('#neDlg').open, count(1));
            same('the tabs: this is By email', 'By email', $('.tabs [aria-current]').textContent);
        }
    ];

    (async function () {
        try {
            await PARTS[part]();
            if (part === PARTS.length - 1) { await done(true); }
        } catch (e) {
            if (e !== P) { R.push({ name: 'part ' + part + ' ran through', ok: false, info: String(e && e.stack || e) }); }
            await done(false);
        }
    })();
})();
