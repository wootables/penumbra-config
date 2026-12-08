// A dashboard's settings: its access list (people_places.py).
finish(async function () {
    const PP = PenumbraPeople, box = q('#dsAuthBox'), inp = q('#dsAuthInput'), away = q('#elsewhere');
    const vals = function () { return qa('.pnb-pill', box).map(function (p) { return p.getAttribute('data-value'); }); };
    const items = function () { return qa('.dash-ac-item', box); };
    window.__info = { label: 'Office of Research', college: 'Research', deptCount: 3 };
    const ab = window.__build($(box), 'Jane Doe <jdoe@ncsu.edu>,jroe,0604,public,ghost9@ncsu.edu,Zed Gone <zed@ncsu.edu>,adminonly');
    await sleep(600);
    ok('a saved list: the same pills as a report\'s, a Unity ID as text', same(vals(), ['Jane Doe <jdoe@ncsu.edu>', '0604', 'public', 'ghost9@ncsu.edu', 'Zed Gone <zed@ncsu.edu>', 'adminonly']) && inp.value === 'jroe' && q('.pnb-pill', box).outerHTML.replace(/ data-pnb-src="saved"/, '').replace(/ title="[^"]*"/, '') === PP.accessPill(PP.accessEntry('Jane Doe <jdoe@ncsu.edu>')).replace(/ title="[^"]*"/, '').replace('&times;', '×'), [vals(), inp.value, q('.pnb-pill', box).outerHTML]);
    ok('a saved list: marked, asked about in one request', window.__ask.length === 1 && same(window.__ask[0].who.slice().sort(), ['ghost9@ncsu.edu', 'jdoe@ncsu.edu', 'zed@ncsu.edu']) && same(marks(box).filter(function (m) { return !/:$/.test(m); }), ['ghost9@ncsu.edu:notfound', 'Zed Gone <zed@ncsu.edu>:inactive']), [window.__ask, marks(box)]);
    ok('it comes back with every entry', same(ab.value().split(',').sort(), 'Jane Doe <jdoe@ncsu.edu>,jroe,0604,public,ghost9@ncsu.edu,Zed Gone <zed@ncsu.edu>,adminonly'.split(',').sort()), ab.value());
    const tip = function (v) { return qa('.pnb-pill', box).filter(function (p) { return p.getAttribute('data-value') === v; })[0].title; };
    ok('tooltips: who a person is, what a code covers, what a word means', /^Jane Doe <jdoe@ncsu\.edu>\nDepartment: Office of Research & Innovation\nJob title: /.test(tip('Jane Doe <jdoe@ncsu.edu>')) && /^0604 - Office of Research\nResearch\n3 departments$/.test(tip('0604')) && /^public - anyone who can sign in/.test(tip('public')) && /^adminonly - matches no one/.test(tip('adminonly')), [tip('Jane Doe <jdoe@ncsu.edu>'), tip('0604'), tip('public')]);

    // suggestions
    qa('.pnb-pill', box).forEach(function (p) { p.remove(); }); inp.value = ''; window.__ask.length = 0;
    typeIn(inp, '0604, doe'); await sleep(450);
    ok('suggestions: the helper\'s rows in buttons, named for a screen reader', !drawn(items().map(function (b) { return b.firstElementChild; }), ['jdoe', 'jdoe2'], { use: 'access' }) && items()[0].getAttribute('aria-label') === PP.rowLabel(person('jdoe'), { use: 'access' }) && q('.dash-access-results', box).getAttribute('aria-label') === 'Directory matches', items().map(function (b) { return b.outerHTML; })[0]);
    press(inp, 'ArrowDown');
    const on1 = document.activeElement === items()[0]; press(document.activeElement, 'ArrowDown'); const on2 = document.activeElement === items()[1];
    document.activeElement.click(); await sleep(300);
    ok('the arrows walk them; a pick makes the pill, and one of what stood before the comma', on1 && on2 && same(vals(), ['Janet Doe <jdoe2@ncsu.edu>', '0604']) && inp.value === '' && items().length === 0 && document.activeElement === inp, [on1, on2, vals(), inp.value]);
    for (let i = 0; i < 14; i++) { window.__DIR.push(window.__P('sam' + i, 'Sam', 'N' + i)); }
    typeIn(inp, 'sam'); await sleep(450);
    const n10 = items().length;
    items()[9].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); await sleep(50);
    ok('ten at most, and a click takes the one clicked', n10 === 10 && vals().indexOf('Sam N9 <sam9@ncsu.edu>') > -1, [n10, vals()]);
    // an answer that comes too late
    window.__lag = 400; typeIn(inp, 'doe'); await sleep(350); press(inp, 'Escape'); await sleep(600);
    const late = items().length;
    typeIn(inp, 'doe'); await sleep(320); window.__lag = 20; typeIn(inp, 'park'); await sleep(900);
    ok('an answer that comes after Escape, or after a newer one, shows nothing', late === 0 && items().length === 1 && /^Kim Park/.test(items()[0].getAttribute('aria-label')), [late, items().map(function (b) { return b.getAttribute('aria-label'); })]);
    // an older answer comes while the next search is still waiting to start
    window.__lag = 100; typeIn(inp, 'doe'); await sleep(340); typeIn(inp, 'park'); await sleep(120);
    const between = items().length; await sleep(700);
    ok('an older answer does not end the search that waits', between === 2 && items().length === 1 && /^Kim Park/.test(items()[0].getAttribute('aria-label')), [between, items().map(function (b) { return b.getAttribute('aria-label'); })]);
    window.__lag = 20;

    // Escape: the page closes the settings on it, so one that closes the list must not get there
    let page = 0; document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { page++; } });
    inp.focus(); press(inp, 'Escape'); const e1 = [items().length, page, document.activeElement === inp];
    press(inp, 'Escape'); const e2 = page;
    typeIn(inp, 'doe'); await sleep(450); press(inp, 'ArrowDown'); press(document.activeElement, 'ArrowDown');
    const onRow = document.activeElement === items()[1]; press(document.activeElement, 'Escape'); const e3 = [items().length, page, document.activeElement === inp];
    ok('Escape over the list closes the list, the next one is the panel\'s', same(e1, [0, 0, true]) && e2 === 1 && onRow && same(e3, [0, 1, true]), [e1, e2, onRow, e3]);

    // typed and left at once, before the search has started
    inp.value = ''; window.__ask.length = 0;
    typeIn(inp, 'doe'); await sleep(50); away.focus(); await sleep(700);
    ok('a box that was left at once opens no list', items().length === 0 && inp.value === 'doe', [items().length, inp.value, window.__ask.length]);
    inp.value = '';

    qa('.pnb-pill', box).forEach(function (p) { p.remove(); });
    typeIn(inp, 'quill'); await sleep(450); const shown = q('.pnb-person-id', items()[0]).textContent; items()[0].click(); await sleep(300);
    ok('someone HR has under another address: the row and the pill are their Unity ID\'s, and there is no mark', shown === 'qquill@ncsu.edu' && same(marks(box), ['Quentin Quill <qquill@ncsu.edu>:']), [shown, marks(box)]);

    // typed and pasted
    qa('.pnb-pill', box).forEach(function (p) { p.remove(); });
    typeIn(inp, 'a@partner.org'); press(inp, ';'); typeIn(inp, 'Jane <jdoe@ncsu.edu>'); press(inp, ','); typeIn(inp, 'jdoe@ncsu.edu'); press(inp, 'Enter'); typeIn(inp, 'jroe'); press(inp, 'Enter');
    ok('a comma, a semicolon or Enter ends an entry; one person is there once', same(vals(), ['a@partner.org', 'Jane <jdoe@ncsu.edu>']) && inp.value === 'jroe', [vals(), inp.value]);
    const left = paste(inp, String.fromCharCode(10) + 'kpark@ncsu.edu' + String.fromCharCode(10) + 'Doe, Jan <jdoe2@ncsu.edu>');
    ok('a pasted column is one entry a line', left === false && same(vals().slice(2), ['kpark@ncsu.edu', 'Doe Jan <jdoe2@ncsu.edu>']) && inp.value === 'jroe', [left, vals(), inp.value]);
    ok('what is still typed is in the list', ab.value() === 'a@partner.org,Jane <jdoe@ncsu.edu>,kpark@ncsu.edu,Doe Jan <jdoe2@ncsu.edu>,jroe', ab.value());
    inp.value = ''; typeIn(inp, 'Kim P <kp@ncsu.eud>'); press(inp, 'Enter'); await sleep(250);
    const f = q('.pnb-pill-fix', box); if (f) { f.click(); } await sleep(300);
    ok('"Did you mean" keeps the name', f && vals().pop() === 'Kim P <kp@ncsu.edu>' && /Replaced kp@ncsu\.eud with kp@ncsu\.edu\./.test(q('.pnb-people-live').textContent), [f && f.textContent, vals(), q('.pnb-people-live').textContent]);
    qa('.pnb-pill .remove-access', box).pop().click(); await sleep(250);
    ok('the x takes it out, says so and gives the box the focus', vals().length === 4 && q('.pnb-people-live').textContent === 'Removed Kim P.' && document.activeElement === inp, [vals(), q('.pnb-people-live').textContent]);
    inp.value = ''; press(inp, 'Backspace', { repeat: true }); const held = vals().length; press(inp, 'Backspace');
    ok('Backspace takes the last one, a held one does not', held === 4 && vals().length === 3, [held, vals().length]);
    typeIn(inp, '1402'); away.focus(); await sleep(300);
    ok('leaving the box makes the pill that is due', vals().pop() === '1402' && inp.value === '', [vals(), inp.value]);
});
