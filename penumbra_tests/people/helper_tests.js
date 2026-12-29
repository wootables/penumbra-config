// js/penumbra_people.js alone (people_helper.py runs it with jQuery and without). Each check pushes { name, ok, info }.
(async function () {
    const R = [], PP = window.PenumbraPeople;
    const ok = function (name, cond, info) { R.push({ name: name, ok: !!cond, info: typeof info === 'string' ? info : JSON.stringify(info) }); };
    const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const person = function (uid) { return window.__DIR.filter(function (p) { return p.username === uid; })[0]; };
    const el = function (html) { const d = document.createElement('div'); d.innerHTML = html; return d.firstChild; };
    const t = function (n, sel) { const x = n.querySelector(sel); return x ? x.textContent : null; };
    const same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };

    // ---- looks: a suggestion
    const row = function (uid, o) { const n = el(PP.rowHtml(person(uid), o)); return { name: t(n, '.pnb-person-name').replace('inactive', ''), id: t(n, '.pnb-person-id'), off: t(n, '.pnb-person-off'), why: n.querySelector('.pnb-person-off') && n.querySelector('.pnb-person-off').title, more: t(n, '.pnb-person-more'), bold: n.querySelectorAll('b').length, one: el(PP.rowHtml(person(uid), o)).nextSibling === null }; };
    const r1 = row('jdoe');
    ok('row: name and address, then department and job title, escaped, one element', same([r1.name, r1.id, r1.more, r1.bold, r1.one, r1.off], ['Jane Doe', 'jdoe@ncsu.edu', 'Office of Research & Innovation · Research Analyst <b>II</b>', 0, true, null]), r1);
    ok('row: the Unity ID or @unityid instead of the address', row('jdoe', { id: 'uid' }).id === 'jdoe' && row('jdoe', { id: 'at' }).id === '@jdoe', [row('jdoe', { id: 'uid' }), row('jdoe', { id: 'at' })]);
    ok('row: an inactive account is marked; why depends on what the list is for', row('zed').off === 'inactive' && row('zed').why === 'This account is inactive: mail may not reach them' && row('zed', { use: 'access' }).why === 'This account is inactive: they may not be able to sign in', [row('zed'), row('zed', { use: 'access' })]);
    ok('row: in an access list the address is the Unity ID\'s, whatever HR has on file', row('qquill').id === 'quentin_quill@ncsu.edu' && row('qquill', { use: 'access' }).id === 'qquill@ncsu.edu' && row('guest', { use: 'access' }).id === 'guest@ncsu.edu' && row('cals_preaward', { use: 'access' }).id === 'cals_preaward@ncsu.edu' && / qquill@ncsu\.edu,/.test(PP.rowLabel(person('qquill'), { use: 'access' })), [row('qquill'), row('qquill', { use: 'access' }), row('guest', { use: 'access' })]);
    ok('row: ...and what there is for someone without a Unity ID', row('', { use: 'access' }).id === 'vera@home.net' && row('', { id: 'uid' }).id === null && row('', { id: 'at' }).id === null, [row('', { use: 'access' }), row('', { id: 'uid' })]);
    ok('row: mail to an inactive account HR has a private address for goes there', row('oxeno').why === 'This account is inactive: mail goes to a private address' && row('oxeno', { use: 'access' }).why === 'This account is inactive: they may not be able to sign in', [row('oxeno').why]);
    ok('row: an account registered by hand says what it is, first', same(['cals_preaward', 'box1', 'bot', 'kpark'].map(function (u) { return row(u).more; }), ['Group account · CALS', 'Shared mailbox · OIT', 'Service account', 'Statistics · Analyst']), ['cals_preaward', 'box1', 'bot', 'kpark'].map(function (u) { return row(u).more; }));
    ok('row: no department on record: its OUC code', row('jdoe2').more === 'OUC 060501', row('jdoe2'));
    ok('row: no name on record: the address takes its place, once', row('noname').name === 'noname@ncsu.edu' && row('noname').id === null, row('noname'));
    ok('row: what a screen reader says is the same, with commas', PP.rowLabel(person('zed')) === 'Zed Gone, zed@ncsu.edu, inactive, History, Lecturer' && PP.rowLabel(person('jdoe'), { id: 'at' }) === 'Jane Doe, @jdoe, Office of Research & Innovation, Research Analyst <b>II</b>' && PP.rowLabel(person('cals_preaward'), { id: 'uid' }) === 'CALS Preaward, cals_preaward, Group account, CALS', [PP.rowLabel(person('zed')), PP.rowLabel(person('jdoe'), { id: 'at' })]);

    // ---- looks: a pill
    const pill = el(PP.pillHtml({ label: 'A "B" <i>', title: 'x"y', cls: 'email-capsule', attrs: { 'data-email': 'a"b@x.edu' }, id: 'abc', rm: 'remove-email' }));
    ok('pill: escaped everywhere, its x a button that names the person', pill.classList.contains('pnb-pill') && pill.classList.contains('email-capsule') && pill.getAttribute('data-email') === 'a"b@x.edu' && pill.title === 'x"y' && t(pill, '.pnb-pill-name') === 'A "B" <i>' && t(pill, '.pnb-pill-id') === 'abc' && pill.querySelector('button.pnb-pill-x.remove-email[type="button"]').getAttribute('aria-label') === 'Remove A "B" <i>' && pill.querySelectorAll('i').length === 0, pill.outerHTML);

    // ---- typed text
    const E = function (s) { const e = PP.accessEntry(s); return e && [e.type, e.value, e.display].join('|'); };
    const kinds = {
        'jdoe': 'text|jdoe|jdoe', 'Jane Doe <jdoe@ncsu.edu>': 'ncsu|Jane Doe <jdoe@ncsu.edu>|Jane Doe', 'jdoe@NCSU.edu': 'ncsu|jdoe@NCSU.edu|jdoe@NCSU.edu',
        'a@partner.org': 'external|a@partner.org|a@partner.org', 'Pat <a@partner.org>': 'external|Pat <a@partner.org>|Pat', '06': 'ouc|06|06', '0604': 'ouc|0604|0604', '060401': 'ouc|060401|060401',
        '060': 'text|060|060', '1234567': 'text|1234567|1234567', 'public': 'public|public|public', 'Public': 'public|Public|Public', 'ADMINONLY': 'adminonly|ADMINONLY|ADMINONLY', ' jroe ': 'text|jroe|jroe', '': null, 'Jane Doe': 'text|Jane Doe|Jane Doe'
    };
    const badKinds = Object.keys(kinds).filter(function (k) { return E(k) !== kinds[k]; }).map(function (k) { return [k, E(k)]; });
    ok('entry: each kind of access list entry (its value is kept as it is written)', badKinds.length === 0, badKinds);
    ok('entry: a Unity ID stays text, everything else is a pill', !PP.isAccessPill('text') && ['ncsu', 'external', 'ouc', 'public', 'adminonly'].every(PP.isAccessPill) && !PP.isAccessPill('toString'));
    const NL = String.fromCharCode(10), splits = [
        ['a, b ,c', ['a', 'b', 'c']], ['jdoe; kpark', ['jdoe', 'kpark']], ['jdoe' + NL + 'kpark' + String.fromCharCode(13) + NL + 'zed', ['jdoe', 'kpark', 'zed']],
        ['Jane Doe <jdoe@ncsu.edu>, 0604, public', ['Jane Doe <jdoe@ncsu.edu>', '0604', 'public']],
        ['Doe, Jane <jdoe@ncsu.edu>; Park, Kim <kpark@ncsu.edu>', ['Doe Jane <jdoe@ncsu.edu>', 'Park Kim <kpark@ncsu.edu>']],
        ['"Doe, Jane" <jdoe@ncsu.edu>, kpark@ncsu.edu', ['Doe Jane <jdoe@ncsu.edu>', 'kpark@ncsu.edu']],
        ['jdoe, Jane Roe <jroe@ncsu.edu>;0604', ['jdoe', 'Jane Roe <jroe@ncsu.edu>', '0604']],
        ['jdoe@ncsu.edu kpark@ncsu.edu zed@ncsu.edu', ['jdoe@ncsu.edu', 'kpark@ncsu.edu', 'zed@ncsu.edu']],
        ['Jane Doe <jdoe@ncsu.edu> Kim Park <kpark@ncsu.edu>', ['Jane Doe <jdoe@ncsu.edu>', 'Kim Park <kpark@ncsu.edu>']],
        ['jdoe@ncsu.edu Kim Park <kpark@ncsu.edu>', ['jdoe@ncsu.edu', 'Kim Park <kpark@ncsu.edu>']],
        ['​jdoe@ncsu.edu﻿', ['jdoe@ncsu.edu']], [' , ;, ', []], ['', []], [null, []], ['Jane Doe', ['Jane Doe']]
    ];
    const badSplit = splits.filter(function (c) { return !same(PP.accessParts(c[0]), c[1]); }).map(function (c) { return [c[0], PP.accessParts(c[0])]; });
    ok('parts: a typed or pasted list, entry by entry (' + splits.length + ' cases)', badSplit.length === 0, badSplit);
    const NL2 = String.fromCharCode(10), pst = function (v, a, z, t) { const i = document.createElement('input'); i.value = v; document.body.appendChild(i); i.setSelectionRange(a, z === undefined ? a : z); const dt = new DataTransfer(); dt.setData('text/plain', t); const r = PP.accessPaste(i, new ClipboardEvent('paste', { clipboardData: dt })); i.remove(); return r; };
    const pastes = [
        [['', 0, 0, 'jdoe'], null], [['kim ', 4, 4, 'park'], null], [['', 0, 0, '  jdoe ' + NL2], null],
        [['', 0, 0, 'Doe, Jane <jdoe@ncsu.edu>'], ['Doe Jane <jdoe@ncsu.edu>']], [['jroe, ', 6, 6, 'Doe, Jane <jdoe@ncsu.edu>'], ['jroe', 'Doe Jane <jdoe@ncsu.edu>']],
        [['jroe, , zed', 6, 6, 'Doe, Jane <jdoe@ncsu.edu>; Park, Kim <kpark@ncsu.edu>'], ['jroe', 'Doe Jane <jdoe@ncsu.edu>', 'Park Kim <kpark@ncsu.edu>', 'zed']],
        [['', 0, 0, 'jdoe, Jane Roe <jroe@ncsu.edu>'], ['jdoe', 'Jane Roe <jroe@ncsu.edu>']], [['', 0, 0, 'PUBLIC, Jane Roe <jroe@ncsu.edu>'], ['PUBLIC', 'Jane Roe <jroe@ncsu.edu>']],
        [['jdoe', 4, 4, '@ncsu.edu, 0604'], ['jdoe@ncsu.edu', '0604']], [['.edu', 0, 0, 'jdoe@ncsu'], ['jdoe@ncsu.edu']], [['abcXYZ', 3, 6, ',jdoe'], ['abc', 'jdoe']],
        [['', 0, 0, 'jdoe' + NL2 + 'kpark' + NL2 + NL2 + '0604'], ['jdoe', 'kpark', '0604']]
    ], badPaste = pastes.filter(function (c) { return !same(pst.apply(null, c[0]), c[1]); }).map(function (c) { return [c[0], pst.apply(null, c[0])]; });
    ok('paste: into the middle of an entry it is part of it, after a comma a list of its own; one word is left to the browser (' + pastes.length + ' cases)', badPaste.length === 0, badPaste);
    const pe = function (o) { const e = PP.accessPerson(o); return e.type + '|' + e.value + '|' + e.display; };
    ok('person: someone picked is "Name <address>", without what would break the list', pe(person('jdoe')) === 'ncsu|Jane Doe <jdoe@ncsu.edu>|Jane Doe' && pe({ name: 'Doe, Jane "JD" <x>; Jr.', value: 'jdoe@ncsu.edu' }) === 'ncsu|Doe Jane JD x Jr. <jdoe@ncsu.edu>|Doe Jane JD x Jr.' && pe(person('noname')) === 'ncsu|noname@ncsu.edu|noname@ncsu.edu' && pe(person('')) === 'external|Vera Nouid <vera@home.net>|Vera Nouid', [pe({ name: 'Doe, Jane "JD" <x>; Jr.', value: 'jdoe@ncsu.edu' }), pe(person('noname')), pe(person('guest'))]);
    ok('person: the entry is their Unity ID\'s address, whatever HR has on file', pe(person('qquill')) === 'ncsu|Quentin Quill <qquill@ncsu.edu>|Quentin Quill' && pe(person('guest')) === 'ncsu|Gail Guest <guest@ncsu.edu>|Gail Guest' && pe(person('oxeno')) === 'ncsu|Olga Xeno <oxeno@ncsu.edu>|Olga Xeno' && pe(person('cals_preaward')) === 'ncsu|CALS Preaward <cals_preaward@ncsu.edu>|CALS Preaward', [pe(person('qquill')), pe(person('guest'))]);
    const mk = function (s) { return el(PP.accessPill(PP.accessEntry(s))); };
    ok('pill of an access list: its class, its data, the address behind it', mk('Jane Doe <jdoe@ncsu.edu>').className === 'pnb-pill access-capsule ncsu-user' && mk('a@x.org').className === 'pnb-pill access-capsule external-email' && mk('0604').className === 'pnb-pill access-capsule ouc-code' && mk('public').className === 'pnb-pill access-capsule keyword-public' && mk('adminonly').className === 'pnb-pill access-capsule keyword-adminonly' &&
        PP.accessAddr(mk('Jane Doe <JDoe@ncsu.edu>')) === 'jdoe@ncsu.edu' && PP.accessAddr(mk('a@x.org')) === 'a@x.org' && PP.accessAddr(mk('0604')) === '' && PP.accessAddr(mk('public')) === '' && mk('0604').getAttribute('data-value') === '0604' && !!mk('0604').querySelector('.remove-access'), mk('0604').outerHTML);
    ok('a corrected address keeps the name', PP.accessFixed(mk('Jane Doe <jdoe@ncsu.ed>'), 'jdoe@ncsu.edu').value === 'Jane Doe <jdoe@ncsu.edu>' && PP.accessFixed(mk('jdoe@ncsu.ed'), 'jdoe@ncsu.edu').value === 'jdoe@ncsu.edu');

    // ---- the directory
    window.__ask.length = 0;
    let got = null;
    PP.search('doe', function (p) { got = p; });
    await sleep(60);
    ok('search: the term is asked once; whoever came is known by address and by Unity ID', same(window.__ask, [{ term: 'doe' }]) && got.length === 2 && PP.known('JDOE@ncsu.edu').name === 'Jane Doe' && PP.known('jdoe').title.indexOf('Research') === 0 && PP.known('nobody') === null, [window.__ask, got && got.length]);
    ok('known: jdoe+reports@ncsu.edu is jdoe for mail, nobody for an access list', PP.known('jdoe+reports@ncsu.edu').uid === 'jdoe' && PP.known('jdoe+reports@ncsu.edu', 'access') === null && PP.known('jdoe@gmail.com') === null);
    window.__ask.length = 0;
    const many = []; for (let i = 0; i < 230; i++) { many.push('u' + i + '@ncsu.edu'); }
    let lk = null;
    PP.lookup(['KPark@ncsu.edu', 'kpark@ncsu.edu', 'a,b@ncsu.edu', ''].concat(many), function (o) { lk = o; });
    await sleep(60);
    ok('lookup: one request, each address once, in small letters, 200 at most', lk === true && window.__ask.length === 1 && window.__ask[0].who.length === 200 && window.__ask[0].who[0] === 'kpark@ncsu.edu' && window.__ask[0].who.lastIndexOf('kpark@ncsu.edu') === 0 && window.__ask[0].who.indexOf('a') < 0 && PP.known('kpark').name === 'Kim Park', [lk, window.__ask.length, window.__ask[0] && window.__ask[0].who.length]);
    ok('lookup: nothing to ask, nothing asked', (function () { let z = null; PP.lookup([], function (o) { z = o; }); return z === true && window.__ask.length === 1; })());
    if (!window.__JQ) { const f = window.__fetched, p = f.filter(function (x) { return x.method === 'POST'; })[0]; ok('without jQuery: a list goes as a form, its addresses never in the URL', p && p.url === 'get_email_recipients.php' && /^application\/x-www-form-urlencoded/.test(p.type), p); }
    window.__ask.length = 0;
    const ab = [];
    PP.about('zed', function (m) { ab.push(m && m.inactive); }); await sleep(60);
    PP.about('zed', function (m) { ab.push(m && m.name); }); PP.about('nobody9', function (m) { ab.push(m); }); await sleep(60);
    PP.about('nobody9', function (m) { ab.push(m); }); await sleep(60);
    ok('about: asked once; someone who is not there is not asked about again', same(ab, [true, 'Zed Gone', null, null]) && same(window.__ask.map(function (a) { return a.who.join(); }), ['zed@ncsu.edu', 'nobody9@ncsu.edu']), [ab, window.__ask]);
    window.__down = true; PP.about('late1', function () { }); await sleep(60); window.__down = false;
    window.__DIR.push(window.__P('late1', 'Late', 'One')); let l1 = null;
    PP.about('late1', function (m) { l1 = m; }); await sleep(60);
    ok('about: no answer is no "not there": asked again', l1 && l1.name === 'Late One', l1);
    PP.saw([{ value: 'two@ncsu.edu', username: 'two', name: 'Two Old', active: 0 }, { value: 'two@ncsu.edu', username: 'two', name: 'Two New', active: 1 }]);
    PP.saw([{ value: 'six@ncsu.edu', username: 'six', name: 'Six New', active: 1 }, { value: 'six@ncsu.edu', username: 'six', name: 'Six Old', active: 0 }]);
    ok('two records of one person: the active one counts, whichever came first', PP.known('two').name === 'Two New' && PP.known('six').name === 'Six New' && !PP.known('six@ncsu.edu').inactive, [PP.known('two'), PP.known('six')]);
    PP.saw([{ value: 'pair@ncsu.edu', username: 'other9', name: 'By Address', active: 1 }, { value: 'pair_two@ncsu.edu', username: 'pair', name: 'By Unity', active: 1 }]);
    ok('known: x@ncsu.edu is whoever HR has under it for mail, whoever signs in as x for an access list', PP.known('pair@ncsu.edu').name === 'By Address' && PP.known('pair@ncsu.edu', 'access').name === 'By Unity' && PP.known('pair').name === 'By Unity' && PP.known('pair', 'access').name === 'By Unity', [PP.known('pair@ncsu.edu'), PP.known('pair@ncsu.edu', 'access')]);
    let t0 = performance.now(), late = null;
    window.__mute = true; PP.search('zz', function (p) { late = [p.length, performance.now() - t0]; }); window.__mute = false;
    await sleep(15500);
    ok('search: no answer at all ends after 15 s with nobody', late && late[0] === 0 && late[1] > 14000, late);

    // ---- a likely slip in the domain (real domains sit one letter away)
    const pos = { 'ncsu.ed': 'ncsu.edu', 'ncsu.eud': 'ncsu.edu', 'ncus.edu': 'ncsu.edu', 'nscu.edu': 'ncsu.edu', 'ncsu.edu.edu': 'ncsu.edu', 'gmial.com': 'gmail.com',
        'gmail.co': 'gmail.com', 'hotmial.com': 'hotmail.com', 'gmail.cmo': 'gmail.com', 'gmai.com': 'gmail.com', 'yaho.com': 'yahoo.com', 'outlok.com': 'outlook.com',
        'iclould.com': 'icloud.com', 'ncsuedu': 'ncsu.edu', 'ncsu..edu': 'ncsu.edu', 'ncsu.edu.': 'ncsu.edu', 'dkue.edu': 'duke.edu', 'gmail.comm': 'gmail.com', 'ncsu.edua': 'ncsu.edu' };
    const badPos = Object.keys(pos).filter(function (d) { return PP.typoFix('jdoe@' + d) !== 'jdoe@' + pos[d]; }).map(function (d) { return d + '->' + PP.typoFix('jdoe@' + d); });
    ok('typo: every listed slip is caught (' + Object.keys(pos).length + ')', badPos.length === 0, badPos);
    const neg = ['ncsu.edu', 'lists.ncsu.edu', 'gmail.com', 'nccu.edu', 'ecsu.edu', 'nsu.edu', 'usc.edu', 'uncg.edu', 'uncc.edu', 'uncw.edu', 'unca.edu', 'mail.com', 'email.com',
        'ymail.com', 'hotmail.fr', 'yahoo.com.br', 'yahoo.co.uk', 'live.com', 'duke.edu', 'unc.edu', 'ad.unc.edu', 'med.unc.edu', 'x.edu', 'gmx.com', 'aol.com', 'ncsu.com', 'co.uk', 'nc.gov', 'dukehealth.org'];
    const badNeg = neg.filter(function (d) { return PP.typoFix('jdoe@' + d) !== ''; }).map(function (d) { return d + '->' + PP.typoFix('jdoe@' + d); });
    ok('typo: real domains are left alone (' + neg.length + ')', badNeg.length === 0, badNeg);
    ok('typo: no address, no answer', PP.typoFix('jdoe') === '' && PP.typoFix('') === '' && PP.typoFix('@ncsu.ed') === '' && PP.typoFix(null) === '');

    // ---- a box of pills
    const mkBox = function (o, html) {
        const d = document.createElement('div');
        d.innerHTML = '<div class="holder"><div class="bx">' + (html || '') + '<input type="text"></div></div>';
        document.body.appendChild(d);
        const bx = d.querySelector('.bx'), inp = bx.querySelector('input'), log = { changed: 0, synced: 0, redrawn: 0 };
        const put = function (s, src) {
            const e = PP.accessEntry(s), p = el(PP.accessPill(e));
            bx.insertBefore(p, inp); b.added(p, src, e.display); return p;
        };
        const b = PP.box(Object.assign({
            el: bx, input: inp, pill: '.access-capsule', addr: PP.accessAddr, use: 'mail', noun: ['recipient', 'recipients'],
            add: function (to, old) { return put(PP.accessFixed(old, to).value, 'fixed'); },
            changed: function () { log.changed++; }, synced: function () { log.synced++; }, redraw: function () { log.redrawn++; }
        }, o || {}));
        return { b: b, put: put, bx: bx, inp: inp, log: log, d: d, live: function () { return d.querySelector('.pnb-people-live').textContent; }, vals: function () { return b.pills().map(function (p) { return p.getAttribute('data-value'); }); } };
    };
    const flagOf = function (p) { return p.getAttribute('data-pnb-flag') || ''; };
    const A = mkBox();
    const live = A.d.querySelector('.pnb-people-live');
    ok('box: what a screen reader hears is a polite status, right after the box', live && live.previousSibling === A.bx && live.getAttribute('role') === 'status' && live.getAttribute('aria-live') === 'polite' && live.classList.contains('sr-only'), live && live.outerHTML);
    window.__ask.length = 0;
    const p1 = A.put('nope1@ncsu.edu', 'typed');
    await sleep(250);
    const said1 = A.live(), asked1 = window.__ask.length;
    await sleep(700);
    ok('typed: said at once with how many there are; asked when the typing has stopped; then marked, said again', said1 === 'Added nope1@ncsu.edu. 1 recipient.' && asked1 === 0 && window.__ask.length === 1 && flagOf(p1) === 'notfound' && A.live() === 'nope1@ncsu.edu was not found in the campus directory: check the spelling.', [said1, asked1, window.__ask, flagOf(p1), A.live()]);
    const rm1 = p1.querySelector('.pnb-pill-x');
    ok('a mark: amber, a sign, words for a screen reader that its x has too, the tooltip', p1.classList.contains('is-flagged') && t(p1, '.pnb-pill-ico[aria-hidden="true"]') === '⚠' && (document.getElementById(rm1.getAttribute('aria-describedby')) || {}).textContent === '(not found in the campus directory)' && /^nope1@ncsu\.edu\nNot found in the campus directory: check the spelling\. \(A mailing list/.test(p1.title), p1.outerHTML);
    window.__ask.length = 0;
    const p2 = A.put('Jane Doe <jdoe@ncsu.edu>', 'picked'), p3 = A.put('Zed Gone <zed@ncsu.edu>', 'picked');
    await sleep(900);
    ok('picked: said, marked when inactive, nobody asked', window.__ask.length === 0 && flagOf(p2) === '' && flagOf(p3) === 'inactive' && A.live() === 'Added Jane Doe and Zed Gone. 3 recipients. zed@ncsu.edu: this account is inactive, so mail may not reach them.', [window.__ask, A.live()]);
    ok('tooltip: name, address, department and job title; an inactive account once', p2.title === 'Jane Doe <jdoe@ncsu.edu>\nDepartment: Office of Research & Innovation\nJob title: Research Analyst <b>II</b>' && p3.title.split('This account is inactive').length === 2, [p2.title, p3.title]);
    const p4 = A.put('a@gmial.com', 'typed'), p5 = A.put('b@partner.org', 'typed');
    await sleep(900);
    ok('a likely slip is marked at once with its fix, nobody is asked; an address outside NC State that HR has for nobody is fine', flagOf(p4) === 'typo' && t(p4, 'button.pnb-pill-fix') === 'Did you mean a@gmail.com?' && flagOf(p5) === '' && same(window.__ask, [{ who: ['b@partner.org'] }]), [p4.outerHTML, window.__ask]);
    ok('summary: every kind in one line', A.b.summary() === '1 address may be mistyped, 1 address is not in the campus directory and 1 account is inactive' && same(A.b.flags().map(function (f) { return f.addr + ':' + f.flag + ':' + f.fix; }), ['nope1@ncsu.edu:notfound:', 'zed@ncsu.edu:inactive:', 'a@gmial.com:typo:a@gmail.com']), [A.b.summary(), A.b.flags()]);
    ok('changed() once for a burst of marks', A.log.changed >= 1 && A.log.changed <= 3, A.log);
    // the fix
    A.inp.value = 'half a na';
    let inPage = null;
    const seen = function (e) { if (e.target.classList && e.target.classList.contains('pnb-pill-fix')) { inPage = document.contains(e.target); } };
    document.addEventListener('click', seen);
    p4.querySelector('.pnb-pill-fix').click();
    document.removeEventListener('click', seen);
    await sleep(250);
    ok('"Did you mean": the corrected pill takes its place, the box keeps what is typed and has the focus', same(A.vals(), ['nope1@ncsu.edu', 'Jane Doe <jdoe@ncsu.edu>', 'Zed Gone <zed@ncsu.edu>', 'a@gmail.com', 'b@partner.org']) && A.inp.value === 'half a na' && document.activeElement === A.inp && A.live() === 'Replaced a@gmial.com with a@gmail.com.', [A.vals(), A.live()]);
    ok('...after the click is over: a page that closes a dialog on a click outside it still finds the pill in the page', inPage === true, inPage);
    const p6 = A.put('Jane <jdoe@ncsu.ed>', 'typed');
    await sleep(250);
    p6.querySelector('.pnb-pill-fix').click();
    await sleep(250);
    ok('...onto someone already there: the slip goes, and it says why', A.vals().length === 5 && A.live() === 'Removed Jane. 5 recipients. jdoe@ncsu.edu is already a recipient.', [A.vals(), A.live()]);
    const synced = A.log.synced, changed = A.log.changed;
    A.b.remove(p1); await sleep(250);
    ok('remove: gone, said by name; the list and the notices are told', A.vals().length === 4 && A.live() === 'Removed nope1@ncsu.edu. 4 recipients.' && A.log.synced === synced + 1 && A.log.changed === changed + 1, [A.live(), A.log]);
    A.b.remove(p1); A.b.remove(null);
    ok('remove: a pill that is gone already is no error', A.vals().length === 4);

    // a saved list: checked in one request, silent
    const B = mkBox({ use: 'access', noun: null, many: 'entries', already: 'is already on the list' });
    window.__ask.length = 0;
    const saved = [];
    for (let i = 0; i < 60; i++) { saved.push('s' + i + '@ncsu.edu'); window.__DIR.push(window.__P('s' + i, 'Sam', 'N' + i, { active: i === 7 ? 0 : 1 })); }
    window.__DIR.push(window.__P('nobody_here', 'Nobody', 'Here'));
    ['0604', 'public', 'a@partner.org', 'ghost@ncsu.edu', 'jane_doe@ncsu.edu', 'jdoe+x@ncsu.edu', 'Quentin <quentin_quill@ncsu.edu>', 'gail@partner.org'].concat(saved).forEach(function (s) { B.put(s, 'saved'); });
    await sleep(700);
    const fl = function (x) { const p = x.b.pills().filter(function (q) { return flagOf(q); }); return p.map(function (q) { return q.getAttribute('data-value') + ':' + flagOf(q); }); };
    ok('saved: a list of 68 is one request, and nothing is said', window.__ask.length === 1 && window.__ask[0].who.length === 66 && B.live() === '', [window.__ask.length, window.__ask[0] && window.__ask[0].who.length, B.live()]);
    ok('saved: who is marked', same(fl(B), ['ghost@ncsu.edu:notfound', 'jane_doe@ncsu.edu:notfound', 'jdoe+x@ncsu.edu:notfound', 'Quentin <quentin_quill@ncsu.edu>:alias', 'gail@partner.org:alias', 's7@ncsu.edu:inactive']), fl(B));
    ok('an access list goes by Unity ID: an alias and jdoe+x let nobody in, and the words say so', /The list goes by Unity ID/.test(B.b.pills()[4].title) && /they may not be able to sign in/.test(B.b.pills().filter(function (p) { return flagOf(p) === 'inactive'; })[0].title), B.b.pills()[4].title);
    const pillOf = function (x, re) { return x.b.pills().filter(function (p) { return re.test(p.getAttribute('data-value')); })[0]; }, q1 = pillOf(B, /quentin/);
    ok('access: HR\'s other address for someone lets nobody in: who it is, why, and their Unity ID\'s to click', t(q1, '.pnb-pill-fix') === 'Did you mean qquill@ncsu.edu?' && t(q1, '.pnb-pill-sr') === '(lets nobody in)' && q1.title === 'Quentin <quentin_quill@ncsu.edu>\nDepartment: Physics\nJob title: Professor\nThis address lets nobody in: an access list goes by Unity ID. Did you mean qquill@ncsu.edu?' && t(pillOf(B, /gail/), '.pnb-pill-fix') === 'Did you mean guest@ncsu.edu?', [q1.outerHTML, pillOf(B, /gail/).outerHTML]);
    ok('summary: those too', B.b.summary() === '2 addresses let nobody in, 3 addresses are not in the campus directory and 1 account is inactive', B.b.summary());
    window.__ask.length = 0;
    if (q1.querySelector('.pnb-pill-fix')) { q1.querySelector('.pnb-pill-fix').click(); } await sleep(900);
    const q2 = pillOf(B, /Quentin/);
    ok('...the click puts it right: the name stays, the mark goes, nobody is asked', q2.getAttribute('data-value') === 'Quentin <qquill@ncsu.edu>' && flagOf(q2) === '' && window.__ask.length === 0 && B.live() === 'Replaced quentin_quill@ncsu.edu with qquill@ncsu.edu.', [q2.outerHTML, window.__ask, B.live()]);
    const q3 = B.put('gail@partner.org', 'typed'); await sleep(250);
    ok('...typed, it is said', flagOf(q3) === 'alias' && B.live() === 'Added gail@partner.org. gail@partner.org lets nobody in: an access list goes by Unity ID. Did you mean guest@ncsu.edu?', B.live());
    B.b.remove(q3, true);
    const M = mkBox(); window.__ask.length = 0;
    const m1 = M.put('quentin_quill@ncsu.edu', 'typed'), m2 = M.put('olga@home.net', 'typed'), m3 = M.put('gail@partner.org', 'typed'); await sleep(900);
    ok('mail: HR\'s address for someone is right, whichever it is; an inactive account is marked under a private one too', flagOf(m1) === '' && flagOf(m3) === '' && flagOf(m2) === 'inactive' && same(window.__ask, [{ who: ['olga@home.net'] }]) && /\nThis account is inactive: mail goes to a private address\.$/.test(m2.title) && M.live() === 'olga@home.net: this account is inactive, so mail goes to a private address.', [m2.outerHTML, window.__ask, M.live()]);
    const b7 = B.put('typo@ncsu.eud', 'typed'); await sleep(250);
    b7.querySelector('.pnb-pill-fix').click(); await sleep(250);
    ok('an access list counts nothing aloud', B.live() === 'Replaced typo@ncsu.eud with typo@ncsu.edu.', B.live());
    B.put('public', 'typed'); await sleep(250);
    ok('...and a keyword is said as it is', B.live() === 'Added public.', B.live());

    // more than one request's worth
    await sleep(900);   // the corrected address just above has its own turn
    const C = mkBox({ use: 'access', noun: null });
    window.__ask.length = 0;
    for (let i = 0; i < 260; i++) { C.put('big' + i + '@ncsu.edu', 'saved'); }
    await sleep(900);
    ok('260 people: two requests, one after the other', same(window.__ask.map(function (a) { return a.who.length; }), [200, 60]) && C.b.flags().length === 260, [window.__ask.map(function (a) { return a.who.length; }), C.b.flags().length]);

    // the campus alias, for mail: the words are searched as a name
    const D = mkBox();
    window.__DIR.push(window.__P('kf', 'Kim', 'Fours'));   // found by "kim ours", and not the one meant
    window.__ask.length = 0;
    const d1 = D.put('pat_oconnor@ncsu.edu', 'typed'), d2 = D.put('j_smith@ncsu.edu', 'typed'), d3 = D.put('kim_yours@ncsu.edu', 'typed');
    await sleep(1200);
    ok('mail: first_last@ncsu.edu is looked for by name; an initial is no name to look for', flagOf(d1) === '' && flagOf(d2) === '' && flagOf(d3) === 'notfound' && same(window.__ask.slice(1).map(function (a) { return a.term; }), ['pat nnor', 'kim ours']) && window.__ask[0].who.length === 3, [flagOf(d1), flagOf(d2), flagOf(d3), window.__ask]);

    [['mdelacr', 'Maria', 'De La Cruz'], ['asjones', 'Ann', 'Smith-Jones'], ['jsmith4', 'Jane', 'Smith']].forEach(function (x) { window.__DIR.push(window.__P(x[0], x[1], x[2])); });
    for (let i = 0; i < 16; i++) { window.__DIR.push(window.__P('lw' + i, 'Lee', 'Adiams')); }
    window.__ask.length = 0;
    const al = { 'maria_de_la_cruz': 'maria cruz', 'ann_smith-jones': 'ann ones', 'jane_smith2': 'jane mith', 'jane.smith3': 'jane mith', 'lee_williams': 'lee iams' }, alIs = {};
    const alPills = Object.keys(al).map(function (a) { return D.put(a + '@ncsu.edu', 'typed'); });
    await sleep(1500);
    Object.keys(al).forEach(function (a, i) { alIs[a] = flagOf(alPills[i]); });
    ok('...De La Cruz, Smith-Jones, the second Jane Smith and a dot for the underscore are found; a full list without the person says nothing (they can be past its end)', same(Object.keys(al).map(function (a) { return alIs[a]; }), ['', '', '', '', '']) && same(window.__ask.slice(1).map(function (a) { return a.term; }), Object.keys(al).map(function (a) { return al[a]; })), [alIs, window.__ask.slice(1)]);

    // no answer says nothing about anyone
    window.__down = true; window.__ask.length = 0;
    const d4 = D.put('quiet@ncsu.edu', 'typed'); await sleep(900);
    const n4 = window.__ask.length, f4 = flagOf(d4);
    window.__down = false; window.__notRead = true;
    const d5 = D.put('quiet2@ncsu.edu', 'typed'); await sleep(900);
    window.__notRead = false;
    const f5 = flagOf(d5);
    const d6 = D.put('quiet3@ncsu.edu', 'typed'); D.b.remove(d4); D.put('quiet@ncsu.edu', 'typed'); await sleep(900);
    ok('the directory is down, or was not read: nobody is marked; asked again with the next one', n4 === 1 && f4 === '' && f5 === '' && flagOf(d6) === 'notfound' && window.__ask[window.__ask.length - 1].who.join() === 'quiet3@ncsu.edu,quiet@ncsu.edu', [n4, f4, f5, flagOf(d6), window.__ask]);
    // your own address, and one without a source
    window.__ask.length = 0;
    const F = mkBox({ self: 'Me@ncsu.edu' });
    const f6 = F.put('me@ncsu.edu', 'typed'), f7 = F.put('app@ncsu.edu'); await sleep(900);
    ok('you are not looked up, nor a pill the app put there itself', window.__ask.length === 0 && flagOf(f6) === '' && flagOf(f7) === '' && F.live() === 'Added me@ncsu.edu. 2 recipients.', [window.__ask, F.live()]);
    // gone before its turn; a box that left the page
    const g1 = F.put('gone1@ncsu.edu', 'typed'); F.b.remove(g1); await sleep(900);
    const g2 = C.put('gone2@ncsu.edu', 'typed'); C.d.remove(); await sleep(900);
    ok('a pill taken out before its turn is not asked about', window.__ask.every(function (a) { return a.who.indexOf('gone1@ncsu.edu') < 0; }), window.__ask);
    ok('a long list is one sentence', await (async function () { ['l1@x.edu', 'l2@x.edu', 'l3@x.edu', 'l4@x.edu'].forEach(function (a) { F.put(a, 'typed'); }); await sleep(250); return F.live() === 'Added 4 addresses. 6 recipients.'; })(), F.live());
    F.bx.style.display = 'none'; F.put('l5@x.edu', 'typed'); await sleep(250);
    ok('nothing is said while the box is not on screen', F.live() === 'Added 4 addresses. 6 recipients.', F.live());
    // the opening lines of a hover card
    const lead = el('<div>' + PP.lead('zed@ncsu.edu', p3, null, 'mail') + '</div>'), lead2 = el('<div>' + PP.lead('jdoe@ncsu.edu', null, null, 'mail') + '</div>');
    ok('card: department and job title, then what is wrong, once; escaped', lead.textContent === 'Department: HistoryJob title: Lecturer⚠ This account is inactive: mail may not reach them.' && lead2.querySelectorAll('b').length === 0 && /Research Analyst <b>II<\/b>/.test(lead2.textContent), [lead.textContent, lead2.innerHTML]);
    const before = window.PenumbraPeople;
    const again = document.createElement('script'); again.textContent = Array.prototype.filter.call(document.scripts, function (s) { return /w\.PenumbraPeople = \{/.test(s.textContent) && !/people_helper\.py/.test(s.textContent); })[0].textContent; document.body.appendChild(again);
    ok('loaded twice, the first one stays (the boxes on the page are its)', window.PenumbraPeople === before);

    document.getElementById('out').textContent = JSON.stringify({ R: R, errs: window.__errs });
})().catch(function (e) { document.getElementById('out').textContent = JSON.stringify({ R: [{ name: 'the test run', ok: false, info: String(e && e.stack || e) }], errs: window.__errs }); });
