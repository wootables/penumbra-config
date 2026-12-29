// The report page's four: To, the Scheduler's Recipients, the Save dialog's Access List, the notes' @ list (people_places.py).
finish(async function () {
    const PP = PenumbraPeople, ev = window.__T.ev;
    const B = {
        to: { box: q('#emailRecipientContainer'), inp: q('#emailInputReal'), live: function () { return q('#emailRecipLive').textContent; } },
        sched: { box: q('#schedEmailContainer'), inp: q('#schedEmailInput'), live: function () { return q('#dlgSched .pnb-people-live').textContent; } },
        access: { box: q('#authAccessContainer'), inp: q('#authAccessInput'), live: function () { return q('#dlgAccess .pnb-people-live').textContent; } }
    };
    const vals = function (b) { return qa('.pnb-pill', b.box).map(function (p) { return p.getAttribute('data-email') || p.getAttribute('data-value'); }); };
    const widget = function (b) { return $(b.inp).autocomplete('widget')[0]; };
    const rows = function (b) { return qa('li.ui-menu-item', widget(b)); };
    const clear = function () { $('.email-capsule, .access-capsule').remove(); $('#emailInputReal, #schedEmailInput, #authAccessInput').val(''); ev('syncEmailHiddenInput')(); ev('syncAccessHiddenInput')(); window.__ask.length = 0; };
    const saved = function () { return q('#serverSaveAuthorized').value; };

    window.__info = { code: '0604', label: 'Office of Research', college: '', deptCount: 3, samples: ['A', 'B', 'C'], scope: 'Unit' };   // get_ouc_info.php
    // the page makes the Scheduler's suggestions with itself, the dialogs' when they open
    ev('_pnbRecipientAutocomplete')('#schedEmailInput', '#schedEmailContainer');
    ev('initEmailAutocomplete')();
    ev('initAccessAutocomplete')();

    // ---- suggestions: one look in all three
    const order = ['jdoe', 'jdoe2'];
    for (const k of ['to', 'sched', 'access']) {
        const b = B[k], o = k === 'access' ? { use: 'access' } : {};
        typeIn(b.inp, 'doe');
        await sleep(500);
        const li = rows(b), kids = li.map(function (l) { return l.children.length; });
        ok(k + ': the suggestions are the helper\'s rows, one element in each item, with its words for a screen reader', widget(b).classList.contains('pnb-people-list') && !drawn(li.map(function (l) { return l.firstElementChild; }), order, o) && same(kids, [1, 1]) && same(li.map(function (l) { return l.getAttribute('aria-label'); }), order.map(function (u) { return PP.rowLabel(person(u), o); })), [drawn(li.map(function (l) { return l.firstElementChild; }), order, o), kids, widget(b).className]);
        press(b.inp, 'ArrowDown');
        press(b.inp, 'Enter');
        await sleep(400);
        const p = qa('.pnb-pill', b.box);
        ok(k + ': Down and Enter make the pill, and only it', p.length === 1 && q('.pnb-pill-name', p[0]).textContent === 'Jane Doe' && b.inp.value === '' && (k === 'access' ? p[0].getAttribute('data-value') === 'Jane Doe <jdoe@ncsu.edu>' && p[0].classList.contains('ncsu-user') : p[0].getAttribute('data-email') === 'jdoe@ncsu.edu' && p[0].getAttribute('data-name') === 'Jane Doe'), [p.map(function (x) { return x.outerHTML; }), b.inp.value]);
        ok(k + ': it is said aloud; nobody is asked about them again', b.live() === (k === 'access' ? 'Added Jane Doe.' : 'Added Jane Doe. 1 recipient.') && window.__ask.length === 1, [b.live(), window.__ask]);
        ok(k + ': the tooltip has the department and the job title', p[0].title === 'Jane Doe <jdoe@ncsu.edu>\nDepartment: Office of Research & Innovation\nJob title: Research Analyst <b>II</b>', p[0].title);
        window.__ask.length = 0;
    }
    ok('the three pills look alike: one class, one name, one x', same(['to', 'sched', 'access'].map(function (k) { const p = q('.pnb-pill', B[k].box); return [p.firstElementChild.className, p.lastElementChild.className.split(' ')[0], p.lastElementChild.getAttribute('aria-label'), p.children.length].join('|'); }), Array(3).fill('pnb-pill-name|pnb-pill-x|Remove Jane Doe|2')));
    ok('picked: each list has its own hidden field', q('#emailRecipient').value === 'jdoe@ncsu.edu;' && saved() === 'Jane Doe <jdoe@ncsu.edu>', [q('#emailRecipient').value, saved()]);

    clear();
    for (const k of ['to', 'sched', 'access']) {
        typeIn(B[k].inp, 'quill'); await sleep(500);
        const id = q('.pnb-person-id', rows(B[k])[0]).textContent;
        press(B[k].inp, 'ArrowDown'); press(B[k].inp, 'Enter'); await sleep(300);
        ok(k + ': someone HR has under another address: ' + (k === 'access' ? 'the list gets their Unity ID\'s' : 'mail goes to that one') + ', and there is no mark',
            same([id].concat(marks(B[k].box)), k === 'access' ? ['qquill@ncsu.edu', 'Quentin Quill <qquill@ncsu.edu>:'] : ['quentin_quill@ncsu.edu', 'quentin_quill@ncsu.edu:']), [id, marks(B[k].box)]);
    }

    // ---- the rest of the box
    clear();
    for (const k of ['to', 'sched']) {
        typeIn(B[k].inp, 'park; doe');
        await sleep(500);
        press(B[k].inp, 'ArrowDown'); press(B[k].inp, 'Enter');
        const left = B[k].inp.value;
        await sleep(500);
        ok(k + ': a pick keeps the names still to look up, and goes on with the next', left === 'park' && same(vals(B[k]), ['jdoe@ncsu.edu']) && same(rows(B[k]).map(function (l) { return l.getAttribute('aria-label').split(',')[0]; }), ['Kim Park']), [left, vals(B[k]), rows(B[k]).length]);
        $(B[k].inp).autocomplete('close');
    }
    typeIn(B.access.inp, 'jroe, 0604, doe'); await sleep(500);
    rows(B.access)[0].firstElementChild.click(); await sleep(200);   // with the mouse
    ok('access: a pick keeps what stands before the comma: a Unity ID as text, a code as a pill', B.access.inp.value === 'jroe, ' && same(vals(B.access), ['Jane Doe <jdoe@ncsu.edu>', '0604']) && saved() === 'Jane Doe <jdoe@ncsu.edu>,0604,jroe' && B.access.live() === 'Added Jane Doe and 0604.', [B.access.inp.value, vals(B.access), saved(), B.access.live()]);
    typeIn(B.access.inp, 'jroe, 1402'); B.access.inp.blur(); await sleep(50);
    ok('access: leaving the box makes the pills that are due; a Unity ID stays text', B.access.inp.value === 'jroe' && same(vals(B.access), ['Jane Doe <jdoe@ncsu.edu>', '0604', '1402']) && saved() === 'Jane Doe <jdoe@ncsu.edu>,0604,1402,jroe', [B.access.inp.value, vals(B.access), saved()]);

    // ---- an address typed whole: Enter comes before the answer to what was typed
    for (const k of ['to', 'sched', 'access']) {
        clear(); window.__lag = 300;
        typeIn(B[k].inp, 'kim'); await sleep(400); typeIn(B[k].inp, 'kim@partner.org'); press(B[k].inp, 'Enter'); await sleep(900);
        window.__lag = 20;
        ok(k + ': a late answer opens no list under the empty box', same(vals(B[k]), ['kim@partner.org']) && B[k].inp.value === '' && $(widget(B[k])).is(':hidden'), [vals(B[k]), $(widget(B[k])).is(':visible')]);
    }

    // ---- a list goes with the text it is for, and Enter leaves part of a name to pick from (jQuery UI closes it by itself in none of these)
    const open = function (b) { return $(widget(b)).is(':visible'); };
    for (const k of ['to', 'sched', 'access']) {
        const b = B[k];
        clear(); window.__lag = 300;   // (2026-12-28, faultfix4) the answer comes 600 ms after the typing, the box is read again 300 ms after the last key: at 650 only the first has been
        typeIn(b.inp, 'kim'); await sleep(400); typeIn(b.inp, ''); await sleep(250);
        const early = open(b); window.__lag = 20; await sleep(300);
        ok(k + ': nor does one that comes when the name is deleted', !early && !open(b), [early, open(b)]);
        clear(); typeIn(b.inp, 'doe'); await sleep(500);
        const was = open(b); typeIn(b.inp, 'do'); await sleep(500);
        ok(k + ': the name is deleted, and its suggestions go', was && !open(b), [was, open(b)]);
        typeIn(b.inp, 'doe'); await sleep(500); press(b.inp, 'Enter'); press(b.inp, 'Enter'); await sleep(400);
        const left = [b.inp.value, open(b), vals(b).length];
        rows(b)[0].firstElementChild.click(); await sleep(300);
        ok(k + ': Enter on part of a name leaves it and its suggestions, and a pick takes its place', same(left, ['doe', true, 0]) && b.inp.value === '' && same(vals(b), [k === 'access' ? 'Jane Doe <jdoe@ncsu.edu>' : 'jdoe@ncsu.edu']), [left, b.inp.value, vals(b)]);
        const seen = [];
        clear();
        for (let i = 0; i < 2; i++) {   // (the second time they are on the list already)
            typeIn(b.inp, 'doe'); await sleep(500); seen.push(open(b));
            b.inp.value = 'kim@partner.org'; press(b.inp, 'Enter'); seen.push(open(b), b.inp.value, vals(b).length);
        }
        ok(k + ': the suggestions go as an address becomes a pill, and when it is there already', same(seen, [true, false, '', 1, true, false, '', 1]), seen);
    }

    // ---- typed: the same checks everywhere, in one request
    clear(); await sleep(800); window.__ask.length = 0;
    for (const k of ['to', 'sched', 'access']) { typeIn(B[k].inp, 'nope1@ncsu.edu'); press(B[k].inp, 'Enter'); typeIn(B[k].inp, 'zed@ncsu.edu'); press(B[k].inp, 'Enter'); }
    await sleep(300);
    const heard = [window.__uew || 0, window.__sew || 0, window.__ask.length];   // the pills are there, the directory has not been asked
    await sleep(900);
    ok('typed in all three: the directory is asked once, for both', window.__ask.length === 1 && same(window.__ask[0].who, ['nope1@ncsu.edu', 'zed@ncsu.edu']), window.__ask);
    ok('typed in all three: the same marks', ['to', 'sched', 'access'].every(function (k) { return same(marks(B[k].box), ['nope1@ncsu.edu:notfound', 'zed@ncsu.edu:inactive']); }), ['to', 'sched', 'access'].map(function (k) { return marks(B[k].box); }));
    ok('...in words that fit the list', /mailing list/.test(q('.is-flagged', B.to.box).title) && q('.is-flagged', B.sched.box).title === q('.is-flagged', B.to.box).title && /goes by Unity ID/.test(q('.is-flagged', B.access.box).title) && /may not be able to sign in/.test(qa('.is-flagged', B.access.box)[1].title) && /mail may not reach/.test(qa('.is-flagged', B.sched.box)[1].title), ['to', 'sched', 'access'].map(function (k) { return qa('.is-flagged', B[k].box).map(function (p) { return p.title; }); }));
    const al = ev('_schedRecipientAlerts')();
    ok('the Scheduler\'s notice names them, as a caution', al.length === 1 && al[0].level === 'caution' && al[0].title === '1 address is not in the campus directory and 1 account is inactive' && /<code>nope1@ncsu\.edu<\/code>, <code>zed@ncsu\.edu<\/code>\. The task can still be saved\./.test(al[0].html), al);
    $('#schedEventType').val('SNAPSHOT');
    ok('...not for a task that mails nobody', ev('_schedRecipientAlerts')().length === 0);
    $('#schedEventType').val('EMAIL');
    ok('marks tell the To dialog and the Scheduler to look at their notices again', heard[2] === 0 && window.__uew > heard[0] && window.__sew > heard[1], [heard, window.__uew, window.__sew]);

    // ---- a likely slip, put right
    clear();
    const slip = { to: 'kpark@ncsu.ed', sched: 'kpark@ncsu.ed', access: 'Kim Park <kpark@ncsu.ed>' };
    for (const k of ['to', 'sched', 'access']) {
        typeIn(B[k].inp, slip[k]); press(B[k].inp, 'Enter'); await sleep(200);
        B[k].inp.value = 'ja';
        const f = q('.pnb-pill-fix', B[k].box), words = f && f.textContent;
        if (f) { f.click(); }
        await sleep(300);
        ok(k + ': "Did you mean" puts the address right and keeps what is typed', words === 'Did you mean kpark@ncsu.edu?' && same(vals(B[k]), [k === 'access' ? 'Kim Park <kpark@ncsu.edu>' : 'kpark@ncsu.edu']) && B[k].inp.value === 'ja' && document.activeElement === B[k].inp && (k === 'to' ? q('#emailRecipient').value === 'kpark@ncsu.edu;' : k === 'access' ? saved() === 'Kim Park <kpark@ncsu.edu>,ja' : true), [words, vals(B[k]), B[k].inp.value, q('#emailRecipient').value, saved()]);
        B[k].inp.value = '';
    }

    // ---- taken out again
    for (const k of ['to', 'sched', 'access']) {
        typeIn(B[k].inp, 'a@partner.org'); press(B[k].inp, 'Enter'); await sleep(250);
        q('.pnb-pill .pnb-pill-x', B[k].box).click(); await sleep(250);
        const said = B[k].live();
        ok(k + ': the x takes it out, says so and gives the box the focus', same(vals(B[k]), ['a@partner.org']) && document.activeElement === B[k].inp && /^Removed (kpark@ncsu\.edu|Kim Park)\.( 1 recipient\.)?$/.test(said), [vals(B[k]), said]);
        press(B[k].inp, 'Backspace', { repeat: true });
        const held = vals(B[k]).length;
        press(B[k].inp, 'Backspace');
        ok(k + ': Backspace in the empty box takes the last one, a held one does not', held === 1 && vals(B[k]).length === 0 && (k === 'to' ? q('#emailRecipient').value === ';' : k === 'access' ? saved() === '' : true), [held, vals(B[k]), saved()]);
    }

    // ---- the Access List's own rules
    clear();
    const A = B.access, NL = String.fromCharCode(10);
    const pasted = function (text, before) { clear(); typeIn(A.inp, before || ''); const left = paste(A.inp, text); return [left, vals(A).join(' | '), A.inp.value, saved()]; };
    let r = pasted('jdoe@ncsu.edu' + NL + 'Kim Park <kpark@ncsu.edu>' + NL + '0604' + NL + 'jroe');
    ok('access: a pasted column is one entry a line', same(r, [false, 'jdoe@ncsu.edu | Kim Park <kpark@ncsu.edu> | 0604', 'jroe, ', 'jdoe@ncsu.edu,Kim Park <kpark@ncsu.edu>,0604,jroe']), r);
    r = pasted('Doe, Jane <jdoe@ncsu.edu>; Park, Kim <kpark@ncsu.edu>', 'jroe, ');
    ok('access: a list out of a mail program, after what is there', same(r, [false, 'Doe Jane <jdoe@ncsu.edu> | Park Kim <kpark@ncsu.edu>', 'jroe, ', 'Doe Jane <jdoe@ncsu.edu>,Park Kim <kpark@ncsu.edu>,jroe']), r);
    r = pasted('Doe, Jane <jdoe@ncsu.edu>');
    ok('access: and one person out of it', same(r, [false, 'Doe Jane <jdoe@ncsu.edu>', '', 'Doe Jane <jdoe@ncsu.edu>']), r);
    r = pasted('jdoe');
    ok('access: one Unity ID is pasted as it is', same(r.slice(0, 3), [true, '', 'jdoe']), r);
    r = pasted('park', 'kim ');
    ok('access: part of a name too, and it is looked up', same(r.slice(0, 3), [true, '', 'kim park']) && (await sleep(500), rows(A).length === 1), [r, rows(A).length]);
    $(A.inp).autocomplete('close');
    clear(); typeIn(A.inp, 'jroe');
    const tab1 = press(A.inp, 'Tab'); typeIn(A.inp, 'a@partner.org'); const tab2 = press(A.inp, 'Tab'), tab3 = press(A.inp, 'Tab', { shiftKey: true });
    ok('access: Tab leaves the box unless it just made a pill', tab1 === true && tab2 === false && tab3 === true && same(vals(A), ['a@partner.org']), [tab1, tab2, tab3, vals(A)]);
    clear(); typeIn(A.inp, '0604jroe'); A.inp.setSelectionRange(4, 4);
    const mid = press(A.inp, ','); typeIn(A.inp, '0604'); const end = press(A.inp, ';');
    ok('access: a comma inside the text is typed; a comma or a semicolon at its end ends the entry', mid === true && end === false && same(vals(A), ['0604']), [mid, end, vals(A)]);
    clear(); typeIn(A.inp, 'jdoe@ncsu.edu'); press(A.inp, 'Enter'); typeIn(A.inp, 'Jane Doe <JDoe@ncsu.edu>'); press(A.inp, 'Enter'); typeIn(A.inp, 'public'); press(A.inp, ','); typeIn(A.inp, 'Public'); press(A.inp, ',');
    ok('access: the same person, or the same word, is there once', same(vals(A), ['jdoe@ncsu.edu', 'public']), vals(A));

    // ...and Enter on a word that is no pill
    const ended = async function (text, then) { $(A.inp).autocomplete('close'); clear(); typeIn(A.inp, text); await sleep(500); const was = open(A); then(); return [was, A.inp.value, open(A)]; };
    r = [await ended('doe', function () { press(A.inp, ','); }), await ended('doe', function () { paste(A.inp, '; jroe; kpark'); }), await ended('doe', function () { press(A.inp, 'Escape'); press(A.inp, 'Enter'); })];
    ok('access: a comma, a paste, or Escape and Enter end an entry over its suggestions, which go at once', same(r, [[true, 'doe, ', false], [true, 'doe, jroe, kpark, ', false], [true, 'doe, ', false]]), r);
    r = [await ended('zzzz', function () { press(A.inp, 'Enter'); }), await ended('ab', function () { press(A.inp, 'Enter'); }), await ended('060', function () { press(A.inp, 'Enter'); })];
    ok('access: Enter ends a word nobody has, and one too short to look up', same(r, [[false, 'zzzz, ', false], [false, 'ab, ', false], [false, '060, ', false]]), r);
    clear(); await sleep(800); window.__ask.length = 0; window.__lag = 300;
    typeIn(A.inp, 'doe'); press(A.inp, 'Enter');
    const asked = window.__ask.length; press(A.inp, 'Enter'); const waits = A.inp.value;
    await sleep(900); window.__lag = 20;
    ok('access: Enter before the suggestions asks for them at once, and once; meanwhile the name stays as it is', asked === 1 && waits === 'doe' && window.__ask.length === 1 && A.inp.value === 'doe' && open(A), [asked, waits, window.__ask, A.inp.value, open(A)]);
    $(A.inp).autocomplete('close'); clear(); ev('populateAccessList')('kpark'); A.inp.focus(); press(A.inp, 'Enter'); await sleep(300);
    r = [A.inp.value, rows(A).length, open(A)]; rows(A)[0].firstElementChild.click(); await sleep(200);
    ok('access: Enter on a saved Unity ID shows whose it is, and a pick makes it their pill', same(r, ['kpark', 1, true]) && A.inp.value === '' && same(vals(A), ['Kim Park <kpark@ncsu.edu>']) && saved() === 'Kim Park <kpark@ncsu.edu>', [r, A.inp.value, vals(A), saved()]);

    // ---- a saved list: the same list comes back, checked in one request, without a word
    clear(); await sleep(800); window.__ask.length = 0;
    const live0 = A.live();
    const list = 'Jane Doe <jdoe@ncsu.edu>,jroe,0604,public,jdoe@ncsu.edu,ghost9@ncsu.edu,Zed Gone <zed@ncsu.edu>,mjones,Pat <a@partner.org>,060';
    ev('populateAccessList')(list);
    await sleep(600);
    ok('access: a saved list comes back with every entry it has', same(saved().split(',').sort(), list.split(',').sort()) && A.inp.value === 'jroe, mjones, 060', [saved(), A.inp.value]);
    ok('access: it is checked in one request, and nothing is said', window.__ask.length === 1 && same(window.__ask[0].who, ['ghost9@ncsu.edu', 'a@partner.org']) && A.live() === live0 && same(marks(A.box).filter(function (m) { return !/:$/.test(m); }), ['ghost9@ncsu.edu:notfound', 'Zed Gone <zed@ncsu.edu>:inactive']), [window.__ask, A.live(), marks(A.box)]);

    // ---- the hover cards
    const card = async function (pill) {
        ev('_pnbHoverCard').hideNow();
        pill.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await sleep(500);
        const c = q('#pnbHoverCard'), t = c && c.classList.contains('open') ? c.innerText.replace(/\s+/g, ' ') : '';
        pill.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
        return t;
    };
    const by = function (b, v) { return qa('.pnb-pill', b.box).filter(function (p) { return (p.getAttribute('data-email') || p.getAttribute('data-value')) === v; })[0]; };
    let c = await card(by(A, 'Jane Doe <jdoe@ncsu.edu>'));
    ok('card: department and job title first, then the recipient variables', /^Jane Doe <jdoe@ncsu\.edu> Department: Office of Research & Innovation Job title: Research Analyst <b>II<\/b> Their directory record.*\{USERNAME\} jdoe/.test(c), c.slice(0, 300));
    c = await card(by(A, 'ghost9@ncsu.edu'));
    ok('card: an address nobody has says so, and nothing about variables', /^ghost9@ncsu\.edu ⚠ Not found in the campus directory: check the spelling\. The list goes by Unity ID/.test(c) && !/\{FNAME\}/.test(c) && !/No directory record/.test(c), c);
    c = await card(by(A, 'Pat <a@partner.org>'));
    ok('card: an address outside NC State on an access list: it opens the report for nobody', /^Pat <a@partner\.org> An address outside NC State\. A scheduled email can go to it, but it opens the report for nobody/.test(c), c);
    c = await card(by(A, '0604'));
    ok('card: an OUC code says what it covers', /^OUC 0604 - Office of Research Grants view access/.test(c), c);
    c = await card(by(A, 'public'));
    ok('card: public explains itself', /^public - open access/.test(c), c);
    typeIn(B.sched.inp, 'zed@ncsu.edu'); press(B.sched.inp, 'Enter'); await sleep(100);
    c = await card(by(B.sched, 'zed@ncsu.edu'));
    ok('card: an inactive account in the Scheduler, with the record it was asked for', /^Zed Gone <zed@ncsu\.edu> Department: History Job title: Lecturer ⚠ This account is inactive: mail may not reach them\. What each recipient variable becomes/.test(c) && /\{LNAME\} Gone/.test(c), c.slice(0, 300));
    ok('the plain title waits while a card can open, and is kept', !by(B.sched, 'zed@ncsu.edu').hasAttribute('title') && /^Zed Gone <zed@ncsu\.edu>\nDepartment: History/.test(by(B.sched, 'zed@ncsu.edu').getAttribute('data-pnb-title')), by(B.sched, 'zed@ncsu.edu').outerHTML);

    // ---- you; a saved task's bare Unity ID; a search that fails
    clear(); await sleep(800); window.__ask.length = 0;
    ev('addEmailCapsule')('jsmith@ncsu.edu', null); ev('addEmailCapsule')('jsmith@ncsu.edu', null, '#schedEmailContainer', '#schedEmailInput');
    typeIn(A.inp, 'jsmith@ncsu.edu'); press(A.inp, 'Enter');
    await sleep(900);
    ok('your own address is never looked up or marked', window.__ask.length === 0 && same(['to', 'sched', 'access'].map(function (k) { return marks(B[k].box)[0]; }), ['jsmith@ncsu.edu:', 'jsmith@ncsu.edu:', 'jsmith@ncsu.edu:']), [window.__ask, marks(B.to.box)]);
    ev('addEmailCapsule')('kpark', null, '#schedEmailContainer', '#schedEmailInput', null, 'saved'); ev('addEmailCapsule')('ghost8', null, '#schedEmailContainer', '#schedEmailInput', null, 'saved');
    await sleep(700);
    ok('the Scheduler: a saved task\'s bare Unity ID is the person\'s', same(marks(B.sched.box), ['jsmith@ncsu.edu:', 'kpark:', 'ghost8:notfound']) && /^Kim Park <kpark>/.test(by(B.sched, 'kpark').title), [marks(B.sched.box), by(B.sched, 'kpark') && by(B.sched, 'kpark').title]);
    window.__down = 401;
    typeIn(B.to.inp, 'someone'); await sleep(500); typeIn(A.inp, 'somebody'); await sleep(500);
    ok('a lapsed sign-in is said so, and the boxes go on working', window.__sso === 2 && !qa('.auth-access-spinner').length && !B.to.inp.classList.contains('ui-autocomplete-loading'), [window.__sso, qa('.auth-access-spinner').length, B.to.inp.className]);
    window.__down = 0;
    typeIn(A.inp, 'kim park'); await sleep(310);
    const spin = qa('.auth-access-spinner').length; await sleep(200);
    ok('access: the spinner comes with the search and goes with its answer', spin <= 1 && !qa('.auth-access-spinner').length && rows(A).length === 1, [spin, rows(A).length]);
    $(A.inp).autocomplete('close'); A.inp.value = '';

    // ---- notes
    const note = q('#note'), fld = Penumbra.mentionField(note, {});
    const at = function (t) { note.focus(); note.textContent = t; const s = getSelection(), g = document.createRange(); g.setStart(note.firstChild, t.length); g.collapse(true); s.removeAllRanges(); s.addRange(g); note.dispatchEvent(new Event('input', { bubbles: true })); };
    at('Ask @doe'); await sleep(400);
    const dd = q('.journal-mention-dropdown'), li = qa('li', dd);
    ok('notes: the @ list has the helper\'s rows, with @unityid', !drawn(li.map(function (l) { return l.firstElementChild; }), order, { id: 'at' }) && li[0].getAttribute('aria-label') === PP.rowLabel(person('jdoe'), { id: 'at' }) && /^Jane Doe, @jdoe, /.test(li[0].getAttribute('aria-label')), [li.length, li[0] && li[0].outerHTML]);
    press(note, 'Enter'); await sleep(50);
    const mp = q('.journal-mention-pill', note);
    ok('notes: a pick is a pill with the name; its tooltip says who it is; the note has @unityid', mp && mp.textContent === 'Jane Doe' && mp.title === PP.rowLabel(person('jdoe'), { id: 'at' }) && fld.getText() === 'Ask @jdoe', [mp && mp.outerHTML, fld.getText()]);
    window.__DIR.push(window.__P('mnew', 'Mia', 'New', { dept: 'Music', title: 'Dean', active: 0 })); window.__ask.length = 0;
    const chip = q('#chip1'); chip.setAttribute('data-uid', 'mnew');
    $(chip).trigger('mouseenter'); await sleep(100); const early = window.__ask.length, first = q('#pnbMentionPop').innerText.replace(/\s+/g, ' ').trim(); await sleep(400);
    const pop = q('#pnbMentionPop').innerText.replace(/\s+/g, ' ').trim();
    $(chip).trigger('mouseleave');
    ok('notes: resting on a name asks once who it is: department, job title, inactive', early === 0 && window.__ask.length === 1 && same(window.__ask[0].who, ['mnew@ncsu.edu']) && first === 'Unity@mnew Emailmnew@ncsu.edu' && pop === 'Mia New Unity@mnew Emailmnew@ncsu.edu DeptMusic TitleDean NoteInactive account', [early, window.__ask, first, pop]);
    await sleep(300);
    $(chip).trigger('mouseenter'); await sleep(50);
    ok('...and the second time it is there at once', /^Mia New/.test(q('#pnbMentionPop').innerText) && window.__ask.length === 1, [q('#pnbMentionPop').innerText, window.__ask.length]);
    $(chip).trigger('mouseleave');
});
